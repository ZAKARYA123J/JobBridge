<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use App\OrganizationRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class OrganizationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $request->string('q')->trim()->toString();

        $organizations = Organization::query()
            ->withCount('offers')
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

    public function show(Organization $organization): OrganizationResource
    {
        return new OrganizationResource($organization->loadCount('offers'));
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
        ]);

        $organization = Organization::create([
            ...$data,
            'slug' => Organization::generateSlug($data['name']),
        ]);

        $organization->users()->attach($request->user(), ['role' => OrganizationRole::Owner->value]);

        return (new OrganizationResource($organization))->response()->setStatusCode(201);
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
        ]);

        if (isset($data['name'])) {
            $data['slug'] = Organization::generateSlug($data['name']);
        }

        $organization->update($data);

        return new OrganizationResource($organization);
    }
}
