<?php

namespace App\Http\Controllers\Api;

use App\ContractType;
use App\ExperienceLevel;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOfferRequest;
use App\Http\Requests\UpdateOfferRequest;
use App\Http\Resources\OfferResource;
use App\Models\Offer;
use App\Models\User;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\UserRole;
use App\WorkMode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class OfferController extends Controller
{
    /** @var array<string, array{0: string, 1: string}> */
    private const SORT_OPTIONS = [
        'latest' => ['created_at', 'desc'],
        'oldest' => ['created_at', 'asc'],
        'title' => ['title', 'asc'],
        'salary_desc' => ['pay_max', 'desc'],
        'salary_asc' => ['pay_max', 'asc'],
    ];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'type' => ['nullable', Rule::in(OfferType::selectableValues())],
            'status' => ['nullable', Rule::enum(OfferStatus::class)],
            'city_id' => ['nullable', 'integer'],
            'sector_id' => ['nullable', 'integer'],
            'organization_id' => ['nullable', 'integer'],
            'contract_type' => ['nullable', Rule::enum(ContractType::class)],
            'work_mode' => ['nullable', Rule::enum(WorkMode::class)],
            'experience' => ['nullable', Rule::enum(ExperienceLevel::class)],
            'pay_period' => ['nullable', Rule::enum(PayPeriod::class)],
            'skills' => ['nullable', 'array'],
            'skills.*' => ['integer'],
            'min_salary' => ['nullable', 'numeric', 'min:0'],
            'mine' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(array_keys(self::SORT_OPTIONS))],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user('sanctum');
        $organizationIds = $user?->organizations()->pluck('organizations.id')->all() ?? [];

        $query = Offer::query()
            ->visible()
            ->with(['organization', 'city', 'sector', 'skills', 'trainingDetail'])
            ->withCount('applications');

        if (! $user || $user->role === UserRole::Candidate) {
            $query->published()->notExpired();
        } elseif (! $user->isAdmin()) {
            $query->where(function ($query) use ($organizationIds): void {
                $query->published()->notExpired()
                    ->orWhereIn('organization_id', $organizationIds);
            });
        }

        if ($request->boolean('mine') && $user && ! $user->isAdmin()) {
            $query->whereIn('organization_id', $organizationIds);
        }

        $search = trim((string) ($filters['q'] ?? ''));
        if ($search !== '') {
            $query->where(function ($query) use ($search): void {
                $query->where('title', 'like', '%'.$search.'%')
                    ->orWhere('summary', 'like', '%'.$search.'%')
                    ->orWhere('description', 'like', '%'.$search.'%')
                    ->orWhereHas('organization', fn ($orgQuery) => $orgQuery->where('name', 'like', '%'.$search.'%'));
            });
        }

        foreach (['type', 'status', 'city_id', 'sector_id', 'organization_id', 'contract_type', 'work_mode', 'experience', 'pay_period'] as $field) {
            if (isset($filters[$field])) {
                $query->where($field, $filters[$field]);
            }
        }

        if (! empty($filters['skills'])) {
            $query->whereHas('skills', fn ($query) => $query->whereIn('skills.id', $filters['skills']));
        }

        if (isset($filters['min_salary'])) {
            $query->where('pay_max', '>=', $filters['min_salary']);
        }

        if ($user) {
            $query->withExists([
                'savedByUsers as is_saved' => fn ($query) => $query->where('user_id', $user->id),
                'applications as has_applied' => fn ($query) => $query->where('user_id', $user->id),
            ]);
        }

        [$column, $direction] = self::SORT_OPTIONS[$filters['sort'] ?? 'latest'];
        $query->orderBy($column, $direction)->orderByDesc('id');

        $offers = $query->paginate($filters['per_page'] ?? 12)->withQueryString();

        return OfferResource::collection($offers)->response();
    }

    public function show(Request $request, Offer $offer): OfferResource
    {
        abort_if($offer->type === OfferType::Training, 404);

        $user = $request->user('sanctum');

        $isPubliclyVisible = $offer->status === OfferStatus::Published
            && ($offer->expires_at === null || $offer->expires_at->isFuture());

        if (! $isPubliclyVisible) {
            abort_unless($user !== null && Gate::forUser($user)->allows('update', $offer), 403);
        }

        return new OfferResource($this->loadRelations($offer, $user));
    }

    public function store(StoreOfferRequest $request): JsonResponse
    {
        Gate::authorize('create', Offer::class);

        $data = $request->validated();
        $skills = $data['skills'] ?? [];
        $training = $data['training'] ?? null;
        unset($data['skills'], $data['training']);

        $status = OfferStatus::from($data['status'] ?? OfferStatus::Draft->value);
        if ($status === OfferStatus::Published && empty($data['published_at'])) {
            $data['published_at'] = now();
        }

        $data['slug'] = Offer::generateSlug($data['title']);

        $offer = DB::transaction(function () use ($data, $skills, $training): Offer {
            $offer = Offer::create($data);

            if ($skills !== []) {
                $offer->skills()->sync($skills);
            }

            if ($training !== null) {
                $offer->trainingDetail()->create($training);
            }

            return $offer;
        });

        return (new OfferResource($this->loadRelations($offer, $request->user())))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateOfferRequest $request, Offer $offer): OfferResource
    {
        Gate::authorize('update', $offer);

        $data = $request->validated();
        $skills = $data['skills'] ?? null;
        $training = $data['training'] ?? null;
        unset($data['skills'], $data['training']);

        if (isset($data['title']) && $data['title'] !== $offer->title) {
            $data['slug'] = Offer::generateSlug($data['title']);
        }

        if (isset($data['status']) && $data['status'] === OfferStatus::Published->value && $offer->published_at === null) {
            $data['published_at'] = now();
        }

        DB::transaction(function () use ($offer, $data, $skills, $training): void {
            $offer->update($data);

            if ($skills !== null) {
                $offer->skills()->sync($skills);
            }

            if ($training !== null) {
                $offer->trainingDetail()->updateOrCreate(['offer_id' => $offer->id], $training);
            }

            if ($offer->type !== OfferType::Training) {
                $offer->trainingDetail()->delete();
            }
        });

        return new OfferResource($this->loadRelations($offer->refresh(), $request->user()));
    }

    public function destroy(Offer $offer): Response
    {
        Gate::authorize('delete', $offer);

        $offer->delete();

        return response()->noContent();
    }

    public function updateStatus(Request $request, Offer $offer): OfferResource
    {
        Gate::authorize('updateStatus', $offer);

        $status = OfferStatus::from($request->validate([
            'status' => ['required', Rule::enum(OfferStatus::class)],
        ])['status']);

        $data = ['status' => $status];
        if ($status === OfferStatus::Published && $offer->published_at === null) {
            $data['published_at'] = now();
        }

        $offer->update($data);

        return new OfferResource($this->loadRelations($offer, $request->user()));
    }

    private function loadRelations(Offer $offer, ?User $user): Offer
    {
        $offer->load(['organization', 'city', 'sector', 'skills', 'trainingDetail'])->loadCount('applications');

        if ($user) {
            $offer->setAttribute('is_saved', $offer->savedByUsers()->where('user_id', $user->id)->exists());
            $offer->setAttribute('has_applied', $offer->applications()->where('user_id', $user->id)->exists());
        }

        return $offer;
    }
}
