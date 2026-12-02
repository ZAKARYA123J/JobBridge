<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\Organization;
use App\Models\User;
use App\OrganizationRole;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();
        $role = UserRole::from($data['role']);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'role' => $role,
        ]);

        if ($role === UserRole::Recruiter) {
            $organization = Organization::create([
                'name' => $data['organization_name'],
                'slug' => Organization::generateSlug($data['organization_name']),
            ]);

            $organization->users()->attach($user, ['role' => OrganizationRole::Owner->value]);
        }

        return (new UserResource($user->load('organizations')))
            ->additional(['token' => $user->createToken('jobbridge-api')->plainTextToken])
            ->response()
            ->setStatusCode(201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => [__('auth.failed')],
            ]);
        }

        return (new UserResource($user->load('organizations')))
            ->additional(['token' => $user->createToken('jobbridge-api')->plainTextToken])
            ->response();
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user()->load('organizations'));
    }

    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->noContent();
    }
}
