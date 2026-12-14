<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

class AdminOrganizationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'verified' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Organization::query()->withCount(['offers', 'users']);

        if ($search = trim((string) ($filters['search'] ?? ''))) {
            $query->where(function ($query) use ($search): void {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->has('verified') && $request->input('verified') !== '') {
            $query->where('verified', $request->boolean('verified'));
        }

        return OrganizationResource::collection(
            $query->latest()->paginate($filters['per_page'] ?? 15)->withQueryString()
        )->response();
    }

    public function verify(Request $request, Organization $organization): OrganizationResource
    {
        $data = $request->validate([
            'verified' => ['required', 'boolean'],
        ]);

        $organization->update(['verified' => $data['verified']]);

        return new OrganizationResource($organization->loadCount(['offers', 'users']));
    }

    public function destroy(Organization $organization): Response
    {
        if ($organization->logo) {
            Storage::disk('public')->delete($organization->logo);
        }

        $organization->delete();

        return response()->noContent();
    }
}
