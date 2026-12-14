<?php

namespace App\Http\Controllers\Api;

use App\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ApplyRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\Offer;
use App\Notifications\DatabaseNotifier;
use App\OfferStatus;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ApplicationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'offer_id' => ['nullable', 'integer'],
            'status' => ['nullable', Rule::enum(ApplicationStatus::class)],
            'mine' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user();
        $query = Application::query()
            ->with(['offer.organization', 'offer.city', 'offer.sector', 'user'])
            ->with(['offer' => fn ($query) => $query->withCount('applications')]);

        if ($user->role === UserRole::Candidate || $request->boolean('mine')) {
            $query->where('user_id', $user->id);
        } elseif (! $user->isAdmin()) {
            $query->whereHas('offer', fn ($query) => $query->whereIn(
                'organization_id',
                $user->organizations()->pluck('organizations.id')
            ));
        }

        if (isset($filters['offer_id'])) {
            $query->where('offer_id', $filters['offer_id']);
        }

        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return ApplicationResource::collection(
            $query->latest()->paginate($filters['per_page'] ?? 12)->withQueryString()
        )->response();
    }

    public function store(ApplyRequest $request, Offer $offer): JsonResponse
    {
        Gate::authorize('create', Application::class);

        abort_unless($offer->status === OfferStatus::Published, 403, 'This offer is not accepting applications.');
        abort_unless($offer->expires_at === null || $offer->expires_at->isFuture(), 403, 'This offer has expired.');
        abort_if($offer->hasApplicationFrom($request->user()->id), 409, 'You have already applied to this offer.');

        if ($request->hasFile('cv')) {
            $cvPath = $request->file('cv')->store('cvs', 'local');
        } else {
            $profileCv = $request->user()->default_cv_path;
            if (! $request->boolean('use_profile_cv') || ! $profileCv || ! Storage::disk('local')->exists($profileCv)) {
                throw ValidationException::withMessages([
                    'cv' => ['Please upload a CV file.'],
                ]);
            }

            $extension = pathinfo($profileCv, PATHINFO_EXTENSION) ?: 'pdf';
            $cvPath = 'cvs/'.Str::random(40).'.'.$extension;
            Storage::disk('local')->copy($profileCv, $cvPath);
        }

        $application = $offer->applications()->create([
            'user_id' => $request->user()->id,
            'cv_path' => $cvPath,
            'cover_letter' => $request->input('cover_letter'),
            'status' => ApplicationStatus::Pending,
        ]);

        $offer->loadMissing('organization.users');
        $offer->organization?->users
            ->reject(fn ($recipient) => $recipient->id === $request->user()->id)
            ->each(fn ($recipient) => DatabaseNotifier::send(
                $recipient,
                'New application received',
                $request->user()->name.' applied for '.$offer->title.'.',
                '/recruiter/applications?offer_id='.$offer->id,
                'application',
                ['application_id' => $application->id, 'offer_id' => $offer->id],
            ));

        return (new ApplicationResource($application->load(['offer.organization', 'user'])))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Application $application): ApplicationResource
    {
        Gate::authorize('view', $application);

        return new ApplicationResource($application->load(['offer.organization', 'offer.city', 'offer.sector', 'user']));
    }

    public function update(Request $request, Application $application): ApplicationResource
    {
        Gate::authorize('update', $application);

        $status = ApplicationStatus::from($request->validate([
            'status' => ['required', Rule::enum(ApplicationStatus::class)],
        ])['status']);

        $previousStatus = $application->status;

        $application->update(['status' => $status]);

        if ($previousStatus !== $status && $application->user_id !== $request->user()->id) {
            $application->loadMissing(['user', 'offer']);

            DatabaseNotifier::send(
                $application->user,
                'Application update',
                'Your application for '.$application->offer->title.' is now '.$status->label().'.',
                '/applications',
                'application',
                ['application_id' => $application->id, 'offer_id' => $application->offer_id],
            );
        }

        return new ApplicationResource($application->load(['offer.organization', 'user']));
    }

    public function destroy(Application $application): Response
    {
        Gate::authorize('delete', $application);

        $this->deleteStoredCv($application->cv_path);
        $application->delete();

        return response()->noContent();
    }

    public function cv(Application $application): StreamedResponse
    {
        Gate::authorize('downloadCv', $application);

        $disk = $this->resolveCvDisk($application->cv_path);
        abort_unless($disk !== null, 404);

        return Storage::disk($disk)->download(
            $application->cv_path,
            'cv-application-'.$application->id.'.'.pathinfo($application->cv_path, PATHINFO_EXTENSION)
        );
    }

    private function resolveCvDisk(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        foreach (['local', 'public'] as $disk) {
            if (Storage::disk($disk)->exists($path)) {
                return $disk;
            }
        }

        return null;
    }

    private function deleteStoredCv(?string $path): void
    {
        if (! $path || $path === 'cvs/demo-cv.pdf') {
            return;
        }

        foreach (['local', 'public'] as $disk) {
            if (Storage::disk($disk)->exists($path)) {
                Storage::disk($disk)->delete($path);
            }
        }
    }
}
