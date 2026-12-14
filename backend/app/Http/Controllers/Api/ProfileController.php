<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\UserRole;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfileController extends Controller
{
    public function show(Request $request): UserResource
    {
        return new UserResource($request->user()->load('organizations'));
    }

    public function update(Request $request): UserResource
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['sometimes', 'string', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'headline' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'website' => ['nullable', 'url', 'max:255'],
            'bio' => ['nullable', 'string', 'max:2000'],
        ]);

        if (isset($data['email']) && $data['email'] !== $user->email) {
            throw ValidationException::withMessages([
                'email' => ['Email addresses cannot be changed.'],
            ]);
        }

        unset($data['email']);

        $user->fill($data);
        $user->save();

        return new UserResource($user->load('organizations'));
    }

    public function updateAvatar(Request $request): UserResource
    {
        $user = $request->user();

        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $path = $request->file('avatar')->store('avatars', 'public');
        $user->update(['avatar_path' => $path]);

        return new UserResource($user->load('organizations'));
    }

    public function destroyAvatar(Request $request): UserResource
    {
        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->update(['avatar_path' => null]);
        }

        return new UserResource($user->load('organizations'));
    }

    public function updateCv(Request $request): UserResource
    {
        $user = $request->user();

        $request->validate([
            'cv' => ['required', 'file', 'mimes:pdf,doc,docx', 'max:4096'],
        ]);

        if ($user->default_cv_path) {
            Storage::disk('local')->delete($user->default_cv_path);
        }

        $path = $request->file('cv')->store('profile-cvs', 'local');
        $user->update(['default_cv_path' => $path]);

        return new UserResource($user->load('organizations'));
    }

    public function downloadCv(Request $request): StreamedResponse
    {
        $user = $request->user();

        abort_unless($user->default_cv_path && Storage::disk('local')->exists($user->default_cv_path), 404);

        return Storage::disk('local')->download(
            $user->default_cv_path,
            'profile-cv-'.$user->id.'.'.pathinfo($user->default_cv_path, PATHINFO_EXTENSION)
        );
    }

    public function destroyCv(Request $request): UserResource
    {
        $user = $request->user();

        if ($user->default_cv_path) {
            Storage::disk('local')->delete($user->default_cv_path);
            $user->update(['default_cv_path' => null]);
        }

        return new UserResource($user->load('organizations'));
    }

    public function updatePassword(Request $request): Response
    {
        $user = $request->user();

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        $user->update([
            'password' => Hash::make($data['password']),
        ]);

        return response()->noContent();
    }

    public function destroy(Request $request): Response
    {
        $user = $request->user();

        $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        if (! Hash::check($request->string('current_password')->toString(), $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        if ($user->isAdmin() && User::where('role', UserRole::Admin->value)->count() <= 1) {
            throw ValidationException::withMessages([
                'current_password' => ['The only admin account cannot be deleted.'],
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
}
