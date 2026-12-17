<?php

namespace App\Http\Controllers\Api;

use App\ContractType;
use App\EducationLevel;
use App\ExperienceLevel;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreOfferRequest;
use App\Http\Requests\UpdateOfferRequest;
use App\Http\Resources\OfferResource;
use App\InternshipCategory;
use App\Models\Offer;
use App\Models\User;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\Services\OfferAlertService;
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
            'region' => ['nullable', 'string', 'max:255'],
            'contract_type' => ['nullable', Rule::enum(ContractType::class)],
            'work_mode' => ['nullable', Rule::enum(WorkMode::class)],
            'experience' => ['nullable', Rule::enum(ExperienceLevel::class)],
            'pay_period' => ['nullable', Rule::enum(PayPeriod::class)],
            'internship_category' => ['nullable', Rule::enum(InternshipCategory::class)],
            'education_level' => ['nullable', Rule::enum(EducationLevel::class)],
            'duration_max' => ['nullable', 'integer', 'min:1', 'max:120'],
            'duration_min' => ['nullable', 'integer', 'min:1', 'max:120'],
            'start_date_from' => ['nullable', 'date'],
            'start_date_to' => ['nullable', 'date'],
            'is_paid' => ['nullable', 'boolean'],
            'expires_after' => ['nullable', 'date'],
            'expires_before' => ['nullable', 'date'],
            'skills' => ['nullable', 'array'],
            'skills.*' => ['integer'],
            'ids' => ['nullable', 'array'],
            'ids.*' => ['integer'],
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

        foreach (['type', 'status', 'city_id', 'sector_id', 'organization_id', 'contract_type', 'work_mode', 'experience', 'pay_period', 'internship_category', 'education_level'] as $field) {
            if (isset($filters[$field])) {
                $query->where($field, $filters[$field]);
            }
        }

        if (! empty($filters['region'])) {
            $region = $filters['region'];
            $query->whereHas('organization', fn ($orgQuery) => $orgQuery->where('region', 'like', '%'.$region.'%'));
        }

        if (isset($filters['duration_min'])) {
            $query->where('duration_months', '>=', $filters['duration_min']);
        }
        if (isset($filters['duration_max'])) {
            $query->where('duration_months', '<=', $filters['duration_max']);
        }
        if (isset($filters['start_date_from'])) {
            $query->whereDate('start_date', '>=', $filters['start_date_from']);
        }
        if (isset($filters['start_date_to'])) {
            $query->whereDate('start_date', '<=', $filters['start_date_to']);
        }
        if ($request->has('is_paid') && $request->input('is_paid') !== '') {
            $query->where('is_paid', $request->boolean('is_paid'));
        }
        if (isset($filters['expires_after'])) {
            $query->whereNotNull('expires_at')->where('expires_at', '>=', $filters['expires_after']);
        }
        if (isset($filters['expires_before'])) {
            $query->whereNotNull('expires_at')->where('expires_at', '<=', $filters['expires_before']);
        }

        if (! empty($filters['skills'])) {
            $query->whereHas('skills', fn ($query) => $query->whereIn('skills.id', $filters['skills']));
        }

        if (! empty($filters['ids'])) {
            $query->whereIn('id', $filters['ids']);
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

    public function recommended(Request $request): JsonResponse
    {
        $user = $request->user('sanctum');
        $limit = min(max($request->integer('limit', 6), 1), 12);
        $organizationIds = $user?->organizations()->pluck('organizations.id')->all() ?? [];

        $query = Offer::query()
            ->visible()
            ->with(['organization', 'city', 'sector', 'skills'])
            ->withCount('applications');

        if (! $user || $user->role === UserRole::Candidate) {
            $query->published()->notExpired();
        } else {
            $query->where(function ($query) use ($organizationIds): void {
                $query->published()->notExpired()->orWhereIn('organization_id', $organizationIds);
            });
        }

        $type = $request->query('type');
        if (in_array($type, OfferType::selectableValues(), true)) {
            $query->where('type', $type);
        } elseif ($user?->role === UserRole::Candidate) {
            $query->where('type', OfferType::Internship);
        }

        if ($user?->role === UserRole::Candidate) {
            $skills = $user->technical_skills ?? [];
            $category = $user->desired_internship_type;
            if ($category) {
                $query->orderByRaw('case when internship_category = ? then 0 else 1 end', [$category]);
            }
            if ($skills !== []) {
                $query->where(function ($query) use ($skills): void {
                    $query->whereHas('skills', function ($query) use ($skills): void {
                        $query->whereIn('name', $skills);
                    })->orWhereHas('organization', fn ($q) => $q->where('name', 'like', '%'.($skills[0] ?? '').'%'));
                });
            }
            if ($user->location) {
                $query->orderByRaw('case when city_id in (select id from cities where name_fr like ?) then 0 else 1 end', ['%'.$user->location.'%']);
            }
        }

        $query->orderByDesc('published_at')->orderByDesc('created_at');

        if ($user) {
            $query->withExists([
                'savedByUsers as is_saved' => fn ($query) => $query->where('user_id', $user->id),
                'applications as has_applied' => fn ($query) => $query->where('user_id', $user->id),
            ]);
        }

        return OfferResource::collection($query->limit($limit)->get())->response();
    }

    public function similar(Offer $offer): JsonResponse
    {
        $query = Offer::query()
            ->visible()
            ->published()
            ->notExpired()
            ->with(['organization', 'city', 'sector', 'skills'])
            ->whereKeyNot($offer->getKey())
            ->where(function ($query) use ($offer): void {
                $query->where('type', $offer->type)
                    ->orWhere('sector_id', $offer->sector_id)
                    ->orWhere('city_id', $offer->city_id);
            })
            ->orderByRaw('case when sector_id = ? then 0 else 1 end', [$offer->sector_id])
            ->latest('published_at')
            ->limit(4);

        return OfferResource::collection($query->get())->response();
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

    public function store(StoreOfferRequest $request, OfferAlertService $alerts): JsonResponse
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

        if ($offer->status === OfferStatus::Published) {
            $alerts->notifyPublished($offer);
        }

        return (new OfferResource($this->loadRelations($offer, $request->user())))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateOfferRequest $request, Offer $offer, OfferAlertService $alerts): OfferResource
    {
        Gate::authorize('update', $offer);

        $data = $request->validated();
        $skills = $data['skills'] ?? null;
        $training = $data['training'] ?? null;
        unset($data['skills'], $data['training']);

        $previousStatus = $offer->status;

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

        $offer->refresh();
        if ($offer->status === OfferStatus::Published && $previousStatus !== OfferStatus::Published) {
            $alerts->notifyPublished($offer);
        }

        return new OfferResource($this->loadRelations($offer, $request->user()));
    }

    public function destroy(Offer $offer): Response
    {
        Gate::authorize('delete', $offer);

        $offer->delete();

        return response()->noContent();
    }

    public function updateStatus(Request $request, Offer $offer, OfferAlertService $alerts): OfferResource
    {
        Gate::authorize('updateStatus', $offer);

        $status = OfferStatus::from($request->validate([
            'status' => ['required', Rule::enum(OfferStatus::class)],
        ])['status']);

        $previousStatus = $offer->status;
        $data = ['status' => $status];
        if ($status === OfferStatus::Published && $offer->published_at === null) {
            $data['published_at'] = now();
        }

        $offer->update($data);
        $offer->refresh();

        if ($offer->status === OfferStatus::Published && $previousStatus !== OfferStatus::Published) {
            $alerts->notifyPublished($offer);
        }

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
