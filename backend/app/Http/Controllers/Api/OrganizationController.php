<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrganizationResource;
use App\Http\Resources\UserResource;
use App\Models\Organization;
use App\Models\User;
use App\OrganizationRole;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrganizationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $request->string('q')->trim()->toString();

        $viewer = $request->user('sanctum');

        $organizations = Organization::query()
            ->withCount(['offers', 'followers'])
            ->when($viewer, fn ($query) => $query->withExists([
                'followers as is_following' => fn ($query) => $query->where('user_id', $viewer->id),
            ]))
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', '%'.$search.'%')
                        ->orWhere('description', 'like', '%'.$search.'%');
                });
            })
            ->orderBy('name')
            ->get();

        return OrganizationResource::collection($organizations)->response();
    }

    public function show(Request $request, Organization $organization): OrganizationResource
    {
        $viewer = $request->user('sanctum');
        $organization->loadCount(['offers', 'users', 'followers']);

        if ($viewer) {
            $organization->setAttribute('is_following', $organization->followers()->whereKey($viewer->id)->exists());
        }

        $organization->load(['offers' => function ($query) use ($viewer): void {
            $query->visible()
                ->published()
                ->notExpired()
                ->with(['city', 'sector', 'skills', 'trainingDetail'])
                ->withCount('applications')
                ->latest('published_at');

            if ($viewer) {
                $query->withExists([
                    'savedByUsers as is_saved' => fn ($query) => $query->where('user_id', $viewer->id),
                    'applications as has_applied' => fn ($query) => $query->where('user_id', $viewer->id),
                ]);
            }
        }]);

        return new OrganizationResource($organization);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Organization::class);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'website' => ['nullable', 'url', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'industry' => ['nullable', 'string', 'max:255'],
            'company_size' => ['nullable', 'string', 'max:30'],
            'founded_year' => ['nullable', 'integer', 'min:1800', 'max:2100'],
            'region' => ['nullable', 'string', 'max:255'],
        ]);

        unset($data['logo']);

        if ($request->hasFile('logo')) {
            $data['logo'] = $request->file('logo')->store('logos', 'public');
        }

        $organization = Organization::create([
            ...$data,
            'slug' => Organization::generateSlug($data['name']),
        ]);

        $organization->users()->attach($request->user(), ['role' => OrganizationRole::Owner->value]);

        return (new OrganizationResource($organization->loadCount('offers')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(Request $request, Organization $organization): OrganizationResource
    {
        Gate::authorize('update', $organization);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'website' => ['nullable', 'url', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:255'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_logo' => ['sometimes', 'boolean'],
            'industry' => ['nullable', 'string', 'max:255'],
            'company_size' => ['nullable', 'string', 'max:30'],
            'founded_year' => ['nullable', 'integer', 'min:1800', 'max:2100'],
            'region' => ['nullable', 'string', 'max:255'],
        ]);

        unset($data['logo'], $data['remove_logo']);

        if ($request->boolean('remove_logo') && $organization->logo) {
            Storage::disk('public')->delete($organization->logo);
            $data['logo'] = null;
        }

        if ($request->hasFile('logo')) {
            if ($organization->logo) {
                Storage::disk('public')->delete($organization->logo);
            }
            $data['logo'] = $request->file('logo')->store('logos', 'public');
        }

        if (isset($data['name']) && $data['name'] !== $organization->name) {
            $data['slug'] = Organization::generateSlug($data['name']);
        }

        $organization->update($data);

        return new OrganizationResource($organization->loadCount('offers'));
    }

    public function follow(Request $request, Organization $organization): JsonResponse
    {
        abort_if($request->user()->isAdmin(), 403, 'Administrators cannot follow organizations.');

        $request->user()->followedOrganizations()->syncWithoutDetaching([$organization->id]);

        return response()->json([
            'data' => [
                'is_following' => true,
                'followers_count' => $organization->followers()->count(),
            ],
        ]);
    }

    public function unfollow(Request $request, Organization $organization): JsonResponse
    {
        $request->user()->followedOrganizations()->detach($organization->id);

        return response()->json([
            'data' => [
                'is_following' => false,
                'followers_count' => $organization->followers()->count(),
            ],
        ]);
    }

    public function members(Organization $organization): JsonResponse
    {
        Gate::authorize('update', $organization);

        $members = $organization->users()
            ->orderBy('name')
            ->get()
            ->map(function (User $member): array {
                return [
                    ...(new UserResource($member))->resolve(),
                    'organization_role' => $member->pivot?->role,
                ];
            });

        return response()->json(['data' => $members]);
    }

    public function addMember(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);

        $data = $request->validate([
            'email' => ['required', 'email', 'exists:users,email'],
            'role' => ['sometimes', Rule::enum(OrganizationRole::class)],
        ]);

        $member = User::where('email', $data['email'])->firstOrFail();

        if ($member->role !== UserRole::Recruiter) {
            throw ValidationException::withMessages([
                'email' => ['Only recruiter accounts can be added to an organization.'],
            ]);
        }

        if ($organization->users()->whereKey($member->id)->exists()) {
            throw ValidationException::withMessages([
                'email' => ['This user is already a member of the organization.'],
            ]);
        }

        $role = $data['role'] ?? OrganizationRole::Recruiter->value;
        $organization->users()->attach($member->id, ['role' => $role]);

        return response()->json([
            'data' => [
                ...(new UserResource($member))->resolve(),
                'organization_role' => $role,
            ],
        ], 201);
    }

    public function removeMember(Organization $organization, User $user): Response
    {
        Gate::authorize('manageMembers', $organization);

        if (! $organization->users()->whereKey($user->id)->exists()) {
            abort(404);
        }

        $pivotRole = $organization->users()->whereKey($user->id)->first()?->pivot?->role;
        $ownerCount = $organization->users()->wherePivot('role', OrganizationRole::Owner->value)->count();

        if ($pivotRole === OrganizationRole::Owner->value && $ownerCount <= 1) {
            throw ValidationException::withMessages([
                'user' => ['The only organization owner cannot be removed.'],
            ]);
        }

        $organization->users()->detach($user->id);

        return response()->noContent();
    }
}
