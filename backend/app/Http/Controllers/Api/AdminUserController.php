<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdminUserResource;
use App\Models\User;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', Rule::enum(UserRole::class)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = User::query()
            ->with('organizations')
            ->withCount(['applications', 'savedOffers', 'organizations']);

        if ($search = trim($filters['search'] ?? '')) {
            $query->where(function ($query) use ($search): void {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if (isset($filters['role'])) {
            $query->where('role', $filters['role']);
        }

        return AdminUserResource::collection(
            $query->latest()->paginate($filters['per_page'] ?? 15)->withQueryString()
        )->response();
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules());

        $role = UserRole::from($data['role']);

        if ($role === UserRole::Admin && $this->adminExists()) {
            throw ValidationException::withMessages([
                'role' => ['Only one admin account is allowed.'],
            ]);
        }

        $user = User::create([
            ...$this->profileAttributes($data),
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'role' => $role,
        ]);

        $user->forceFill(['email_verified_at' => now()])->save();

        return (new AdminUserResource($this->loadRelations($user)))
            ->response()
            ->setStatusCode(201);
    }

    public function update(Request $request, User $user): AdminUserResource
    {
        $data = $request->validate($this->rules($user));
        $role = UserRole::from($data['role']);

        if ($user->is($request->user()) && $role !== $user->role) {
            throw ValidationException::withMessages([
                'role' => ['You cannot change your own role.'],
            ]);
        }

        if ($role === UserRole::Admin && $user->role !== UserRole::Admin && $this->adminExists($user)) {
            throw ValidationException::withMessages([
                'role' => ['Only one admin account is allowed.'],
            ]);
        }

        if (isset($data['email']) && $data['email'] !== $user->email) {
            throw ValidationException::withMessages([
                'email' => ['Email addresses cannot be changed.'],
            ]);
        }

        $user->fill([
            ...$this->profileAttributes($data),
            'role' => $role,
        ]);

        if (! empty($data['password'])) {
            $user->password = Hash::make($data['password']);
        }

        $user->save();

        return new AdminUserResource($this->loadRelations($user));
    }

    public function destroy(Request $request, User $user): Response
    {
        abort_if(
            $request->user()->is($user),
            422,
            'You cannot delete your own account from the admin area.'
        );

        if ($user->isAdmin() && ! $this->adminExists($user)) {
            throw ValidationException::withMessages([
                'user' => ['The only admin account cannot be deleted.'],
            ]);
        }

        foreach ($user->applications()->pluck('cv_path') as $cvPath) {
            if ($cvPath && $cvPath !== 'cvs/demo-cv.pdf') {
                Storage::disk('local')->delete($cvPath);
                Storage::disk('public')->delete($cvPath);
            }
        }

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        if ($user->default_cv_path) {
            Storage::disk('local')->delete($user->default_cv_path);
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private function rules(?User $user = null): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => $user
                ? ['sometimes', 'string', 'lowercase', 'email', 'max:255']
                : ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => [
                $user ? 'nullable' : 'required',
                'confirmed',
                Password::defaults(),
            ],
            'role' => ['required', Rule::enum(UserRole::class)],
            'phone' => ['nullable', 'string', 'max:30'],
            'headline' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'website' => ['nullable', 'url', 'max:255'],
            'bio' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function profileAttributes(array $data): array
    {
        return [
            'name' => $data['name'],
            'phone' => $data['phone'] ?? null,
            'headline' => $data['headline'] ?? null,
            'location' => $data['location'] ?? null,
            'website' => $data['website'] ?? null,
            'bio' => $data['bio'] ?? null,
        ];
    }

    private function loadRelations(User $user): User
    {
        return $user->load('organizations')->loadCount(['applications', 'savedOffers', 'organizations']);
    }

    private function adminExists(?User $except = null): bool
    {
        return User::query()
            ->where('role', UserRole::Admin->value)
            ->when($except, fn ($query) => $query->whereKeyNot($except->getKey()))
            ->exists();
    }
}
