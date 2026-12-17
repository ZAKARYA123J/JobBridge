<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\CloudinaryService;
use App\UserRole;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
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

    public function completeProfile(Request $request): UserResource
    {
        $user = $request->user();

        abort_unless($user->role === UserRole::Candidate, 403, 'Only candidates can complete a candidate profile.');

        $data = Validator::make($request->only([
            'name',
            'phone',
            'headline',
            'location',
            'website',
            'bio',
        ]), [
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'headline' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'website' => ['nullable', 'url', 'max:255'],
            'bio' => ['nullable', 'string', 'max:2000'],
        ])->validate();

        if (! $user->default_cv_path) {
            throw ValidationException::withMessages([
                'cv' => ['Please upload your CV to finish your profile.'],
            ]);
        }

        $user->fill($data);
        $user->profile_completed_at = now();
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

    public function updateCv(Request $request, CloudinaryService $cloudinary): UserResource
    {
        $user = $request->user();

        $request->validate([
            'cv' => ['required', 'file', 'mimes:pdf,doc,docx', 'max:4096'],
        ]);

        $this->deleteCv($user, $cloudinary);

        $upload = $cloudinary->uploadCv($request->file('cv'), $user->id);

        $user->update([
            'default_cv_path' => $upload['public_id'],
            'default_cv_version' => $upload['version'],
            'default_cv_filename' => $request->file('cv')->getClientOriginalName(),
        ]);

        return new UserResource($user->load('organizations'));
    }

    public function downloadCv(Request $request, CloudinaryService $cloudinary): Response|StreamedResponse
    {
        $user = $request->user();

        abort_unless($user->default_cv_path, 404);

        $url = $cloudinary->cvUrl($user->default_cv_path, $user->default_cv_version);
        if ($url) {
            return $cloudinary->download($url, $user->default_cv_filename ?: 'profile-cv.pdf');
        }

        foreach (['local', 'public'] as $disk) {
            if (Storage::disk($disk)->exists($user->default_cv_path)) {
                return Storage::disk($disk)->download(
                    $user->default_cv_path,
                    $user->default_cv_filename ?: 'profile-cv-'.$user->id.'.'.pathinfo($user->default_cv_path, PATHINFO_EXTENSION)
                );
            }
        }

        abort(404);
    }

    public function destroyCv(Request $request, CloudinaryService $cloudinary): UserResource
    {
        $user = $request->user();

        $this->deleteCv($user, $cloudinary);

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

    public function destroy(Request $request, CloudinaryService $cloudinary): Response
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

        foreach ($user->applications as $application) {
            if ($application->video_path) {
                $cloudinary->deleteVideo($application->video_path);
            }

            if ($application->cv_path) {
                $cloudinary->deleteCv($application->cv_path);
                foreach (['local', 'public'] as $disk) {
                    if (Storage::disk($disk)->exists($application->cv_path)) {
                        Storage::disk($disk)->delete($application->cv_path);
                    }
                }
            }
        }

        $this->deleteCv($user, $cloudinary);

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->noContent();
    }

    private function deleteCv(User $user, CloudinaryService $cloudinary): void
    {
        if (! $user->default_cv_path) {
            return;
        }

        $cloudinary->deleteCv($user->default_cv_path);

        foreach (['local', 'public'] as $disk) {
            if (Storage::disk($disk)->exists($user->default_cv_path)) {
                Storage::disk($disk)->delete($user->default_cv_path);
            }
        }

        $user->update([
            'default_cv_path' => null,
            'default_cv_version' => null,
            'default_cv_filename' => null,
        ]);
    }
}
