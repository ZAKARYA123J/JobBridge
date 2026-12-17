<?php

namespace App\Http\Controllers\Api;

use App\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ApplyRequest;
use App\Http\Resources\ApplicationNoteResource;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\Offer;
use App\Models\User;
use App\Notifications\DatabaseNotifier;
use App\OfferStatus;
use App\Services\CloudinaryService;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Http;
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
            'institution' => ['nullable', 'string', 'max:255'],
            'degree' => ['nullable', 'string', 'max:120'],
            'skill' => ['nullable', 'string', 'max:100'],
            'min_rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'q' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $isCandidateView = $user->role === UserRole::Candidate || $request->boolean('mine');
        $query = $this->filteredQuery($request, $filters, $user);

        $with = [
            'offer.organization', 'offer.city', 'offer.sector', 'user',
            'statusHistory.actor', 'interviews',
        ];
        if (! $isCandidateView || $user->isAdmin()) {
            $with[] = 'notes.recruiter';
        }

        $query->with($with)->with(['offer' => fn ($query) => $query->withCount('applications')]);

        return ApplicationResource::collection(
            $query->latest()->paginate($filters['per_page'] ?? 12)->withQueryString()
        )->response();
    }

    public function store(ApplyRequest $request, Offer $offer, CloudinaryService $cloudinary): JsonResponse
    {
        Gate::authorize('create', Application::class);

        abort_unless($offer->status === OfferStatus::Published, 403, 'This offer is not accepting applications.');
        abort_unless($offer->expires_at === null || $offer->expires_at->isFuture(), 403, 'This offer has expired.');
        abort_if($offer->hasApplicationFrom($request->user()->id), 409, 'You have already applied to this offer.');

        $user = $request->user();
        $cv = $this->resolveApplicationCv($user, $request, $cloudinary);

        $video = null;
        if ($request->hasFile('video')) {
            $video = $cloudinary->uploadVideo($request->file('video'), $user->id);
        }

        $answers = collect($request->input('answers', []))
            ->map(fn ($answer): string => is_string($answer) ? trim($answer) : (string) $answer)
            ->values()
            ->all();

        $application = $offer->applications()->create([
            'user_id' => $user->id,
            'cv_path' => $cv['path'],
            'cv_version' => $cv['version'],
            'cv_filename' => $cv['filename'],
            'cover_letter' => $request->input('cover_letter'),
            'answers' => $answers ?: null,
            'video_path' => $video['public_id'] ?? null,
            'video_url' => $video['secure_url'] ?? null,
            'video_version' => $video['version'] ?? null,
            'video_filename' => $request->hasFile('video') ? $request->file('video')->getClientOriginalName() : null,
            'status' => ApplicationStatus::Pending,
        ]);

        $application->statusHistory()->create([
            'from_status' => null,
            'to_status' => ApplicationStatus::Pending,
            'changed_by' => $user->id,
            'note' => 'Application submitted',
            'created_at' => now(),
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

        return (new ApplicationResource($this->loadApplication($application, $request->user())))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, Application $application): ApplicationResource
    {
        Gate::authorize('view', $application);

        return new ApplicationResource($this->loadApplication($application, $request->user()));
    }

    public function update(Request $request, Application $application): ApplicationResource
    {
        Gate::authorize('update', $application);

        $data = $request->validate([
            'status' => ['nullable', Rule::enum(ApplicationStatus::class), 'required_without:rating'],
            'rating' => ['nullable', 'integer', 'min:1', 'max:5', 'required_without:status'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $previousStatus = $application->status;

        if (isset($data['status'])) {
            $status = ApplicationStatus::from($data['status']);
            $application->update(['status' => $status]);

            if ($previousStatus !== $status) {
                $application->statusHistory()->create([
                    'from_status' => $previousStatus,
                    'to_status' => $status,
                    'changed_by' => $request->user()->id,
                    'note' => $data['note'] ?? null,
                    'created_at' => now(),
                ]);

                if ($application->user_id !== $request->user()->id) {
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
            }
        }

        if (array_key_exists('rating', $data)) {
            $application->update(['rating' => $data['rating']]);
        }

        return new ApplicationResource($this->loadApplication($application->refresh(), $request->user()));
    }

    public function withdraw(Request $request, Application $application): ApplicationResource
    {
        abort_unless($application->user_id === $request->user()->id, 403, 'You can only withdraw your own application.');

        if ($application->status !== ApplicationStatus::Withdrawn) {
            $previousStatus = $application->status;
            $application->update([
                'status' => ApplicationStatus::Withdrawn,
                'withdrawn_at' => now(),
            ]);
            $application->statusHistory()->create([
                'from_status' => $previousStatus,
                'to_status' => ApplicationStatus::Withdrawn,
                'changed_by' => $request->user()->id,
                'note' => 'Application withdrawn by candidate',
                'created_at' => now(),
            ]);

            $application->loadMissing('offer.organization.users');
            $application->offer?->organization?->users
                ->each(fn ($recipient) => DatabaseNotifier::send(
                    $recipient,
                    'Application withdrawn',
                    $request->user()->name.' withdrew their application for '.$application->offer->title.'.',
                    '/recruiter/applications?offer_id='.$application->offer_id,
                    'application',
                    ['application_id' => $application->id, 'offer_id' => $application->offer_id],
                ));
        }

        return new ApplicationResource($this->loadApplication($application->refresh(), $request->user()));
    }

    public function destroy(Application $application, CloudinaryService $cloudinary): Response
    {
        Gate::authorize('delete', $application);

        if ($application->video_path) {
            $cloudinary->deleteVideo($application->video_path);
        }
        if ($application->cv_path) {
            $cloudinary->deleteCv($application->cv_path);
            $this->deleteStoredCv($application->cv_path);
        }
        $application->delete();

        return response()->noContent();
    }

    public function cv(Application $application, CloudinaryService $cloudinary): Response|StreamedResponse
    {
        Gate::authorize('downloadCv', $application);

        $filename = $application->cv_filename
            ?: 'cv-application-'.$application->id.'.'.pathinfo($application->cv_path ?: '', PATHINFO_EXTENSION);

        $url = $cloudinary->cvUrl($application->cv_path, $application->cv_version);
        if ($url) {
            return $cloudinary->download($url, $filename);
        }

        $disk = $this->resolveCvDisk($application->cv_path);
        abort_unless($disk !== null, 404);

        return Storage::disk($disk)->download($application->cv_path, $filename);
    }

    public function video(Request $request, Application $application, CloudinaryService $cloudinary): Response
    {
        Gate::authorize('view', $application);

        $url = $cloudinary->videoUrl($application->video_path, $application->video_version)
            ?: $application->video_url;
        abort_unless(filled($url), 404);

        $upstreamHeaders = [];
        if ($range = $request->header('Range')) {
            $upstreamHeaders['Range'] = $range;
        }

        $upstream = Http::timeout(45)->withHeaders($upstreamHeaders)->get($url);
        abort_unless($upstream->successful(), 404);

        $headers = [
            'Content-Type' => $upstream->header('Content-Type') ?: 'video/webm',
            'Accept-Ranges' => 'bytes',
            'Cache-Control' => 'private, no-store',
        ];
        if ($contentRange = $upstream->header('Content-Range')) {
            $headers['Content-Range'] = $contentRange;
        }
        if ($contentLength = $upstream->header('Content-Length')) {
            $headers['Content-Length'] = $contentLength;
        }

        $status = $upstream->status() === 206 ? 206 : 200;

        return response($upstream->body(), $status, $headers);
    }

    public function storeNote(Request $request, Application $application): JsonResponse
    {
        Gate::authorize('update', $application);

        $data = $request->validate([
            'note' => ['required', 'string', 'max:5000'],
        ]);

        $note = $application->notes()->create([
            'recruiter_id' => $request->user()->id,
            'note' => trim($data['note']),
        ]);

        return (new ApplicationNoteResource($note->load('recruiter')))
            ->response()
            ->setStatusCode(201);
    }

    public function compare(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:4'],
            'ids.*' => ['integer', 'exists:applications,id'],
        ]);

        $applications = Application::query()
            ->withVisibleOffer()
            ->with([
                'offer.organization', 'offer.city', 'offer.sector', 'user',
                'statusHistory.actor', 'interviews', 'notes.recruiter',
            ])
            ->whereIn('id', $data['ids'])
            ->get()
            ->filter(fn (Application $application): bool => Gate::forUser($request->user())->allows('view', $application))
            ->values();

        return ApplicationResource::collection($applications)->response();
    }

    public function export(Request $request): Response
    {
        $filters = $request->validate([
            'offer_id' => ['nullable', 'integer'],
            'status' => ['nullable', Rule::enum(ApplicationStatus::class)],
            'institution' => ['nullable', 'string', 'max:255'],
            'degree' => ['nullable', 'string', 'max:120'],
            'skill' => ['nullable', 'string', 'max:100'],
            'min_rating' => ['nullable', 'integer', 'min:1', 'max:5'],
            'q' => ['nullable', 'string', 'max:255'],
        ]);

        $applications = $this->filteredQuery($request, $filters, $request->user())
            ->with(['offer.organization', 'user'])
            ->latest()
            ->limit(2000)
            ->get();

        $handle = fopen('php://temp', 'r+');
        fputcsv($handle, [
            'Candidate', 'Email', 'Phone', 'Offer', 'Organization', 'Status',
            'Rating', 'Institution', 'Degree', 'Field of study', 'Applied at',
        ]);

        foreach ($applications as $application) {
            fputcsv($handle, [
                $application->user?->name,
                $application->user?->email,
                $application->user?->phone,
                $application->offer?->title,
                $application->offer?->organization?->name,
                $application->status?->label(),
                $application->rating,
                $application->user?->institution,
                $application->user?->degree,
                $application->user?->field_of_study,
                $application->created_at?->toISOString(),
            ]);
        }

        rewind($handle);
        $csv = stream_get_contents($handle);
        fclose($handle);

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="applications.csv"',
        ]);
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function filteredQuery(Request $request, array $filters, User $user)
    {
        $isCandidateView = $user->role === UserRole::Candidate || $request->boolean('mine');
        $query = Application::query()->withVisibleOffer();

        if ($isCandidateView) {
            $query->where('user_id', $user->id);
        } elseif (! $user->isAdmin()) {
            $query->whereHas('offer', fn ($query) => $query->whereIn(
                'organization_id',
                $user->organizations()->pluck('organizations.id')
            ));
        } elseif (! $request->boolean('mine')) {
            // Admins can see all applications.
        }

        if (isset($filters['offer_id'])) {
            $query->where('offer_id', $filters['offer_id']);
        }

        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (isset($filters['min_rating'])) {
            $query->where('rating', '>=', $filters['min_rating']);
        }

        $search = trim((string) ($filters['q'] ?? ''));
        if ($search !== '') {
            $query->whereHas('user', function ($query) use ($search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', '%'.$search.'%')
                        ->orWhere('email', 'like', '%'.$search.'%');
                });
            });
        }

        if (! empty($filters['institution'])) {
            $institution = $filters['institution'];
            $query->whereHas('user', fn ($query) => $query->where('institution', 'like', '%'.$institution.'%'));
        }

        if (! empty($filters['degree'])) {
            $degree = $filters['degree'];
            $query->whereHas('user', fn ($query) => $query->where('degree', 'like', '%'.$degree.'%'));
        }

        if (! empty($filters['skill'])) {
            $skill = $filters['skill'];
            $query->whereHas('user', fn ($query) => $query->where('technical_skills', 'like', '%'.$skill.'%'));
        }

        return $query;
    }

    /**
     * @return array{path: string, version: ?int, filename: ?string}
     */
    private function resolveApplicationCv(User $user, Request $request, CloudinaryService $cloudinary): array
    {
        if ($request->hasFile('cv')) {
            $file = $request->file('cv');
            $upload = $cloudinary->uploadCv($file, $user->id);

            $user->cvs()->update(['is_default' => false]);
            $candidateCv = $user->cvs()->create([
                'name' => $file->getClientOriginalName(),
                'file_path' => $upload['public_id'],
                'file_version' => $upload['version'],
                'filename' => $file->getClientOriginalName(),
                'is_default' => true,
            ]);
            $user->update([
                'default_cv_path' => $candidateCv->file_path,
                'default_cv_version' => $candidateCv->file_version,
                'default_cv_filename' => $candidateCv->filename,
            ]);

            $copy = $cloudinary->copyCv($upload['secure_url'], $user->id, $file->getClientOriginalName());

            return [
                'path' => $copy['public_id'],
                'version' => $copy['version'],
                'filename' => $file->getClientOriginalName(),
            ];
        }

        if ($request->filled('cv_id')) {
            $cv = $user->cvs()->whereKey($request->integer('cv_id'))->first();
            if (! $cv) {
                throw ValidationException::withMessages([
                    'cv_id' => ['The selected CV is not available in your profile.'],
                ]);
            }

            return $this->snapshotCv($user, $cv->file_path, $cv->file_version, $cv->filename, $cloudinary);
        }

        $profileCv = $user->default_cv_path;

        if (! $profileCv) {
            throw ValidationException::withMessages([
                'cv' => ['Please upload your CV in your profile before applying.'],
            ]);
        }

        return $this->snapshotCv(
            $user,
            $profileCv,
            $user->default_cv_version,
            $user->default_cv_filename,
            $cloudinary,
        );
    }

    /**
     * @return array{path: string, version: ?int, filename: ?string}
     */
    private function snapshotCv(
        User $user,
        string $sourcePath,
        ?int $sourceVersion,
        ?string $filename,
        CloudinaryService $cloudinary,
    ): array {
        $sourceUrl = $cloudinary->cvUrl($sourcePath, $sourceVersion);

        if ($sourceUrl) {
            $upload = $cloudinary->copyCv($sourceUrl, $user->id, $filename);

            return [
                'path' => $upload['public_id'],
                'version' => $upload['version'],
                'filename' => $filename,
            ];
        }

        $disk = null;
        foreach (['local', 'public'] as $candidateDisk) {
            if (Storage::disk($candidateDisk)->exists($sourcePath)) {
                $disk = $candidateDisk;
                break;
            }
        }

        if (! $disk) {
            throw ValidationException::withMessages([
                'cv' => ['Your saved CV is no longer available. Please upload a new one in your profile.'],
            ]);
        }

        $extension = pathinfo($sourcePath, PATHINFO_EXTENSION) ?: 'pdf';
        $path = 'cvs/'.Str::random(40).'.'.$extension;
        Storage::disk($disk)->copy($sourcePath, $path);

        return ['path' => $path, 'version' => null, 'filename' => $filename];
    }

    private function loadApplication(Application $application, ?User $viewer = null): Application
    {
        $relations = [
            'offer.organization', 'offer.city', 'offer.sector', 'user',
            'statusHistory.actor', 'interviews',
        ];

        if ($viewer && ($viewer->isAdmin() || $viewer->id !== $application->user_id)) {
            $relations[] = 'notes.recruiter';
        }

        return $application->load($relations);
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
