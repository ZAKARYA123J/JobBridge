<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\InternshipCategory;
use App\Models\CandidateCv;
use App\Models\User;
use App\Services\CloudinaryService;
use App\UserRole;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfileController extends Controller
{
    public function show(Request $request): UserResource
    {
        return new UserResource($request->user()->load(['organizations', 'cvs']));
    }

    public function update(Request $request): UserResource
    {
        $user = $request->user();

        $data = $request->validate($this->profileRules(true));

        if (isset($data['email']) && $data['email'] !== $user->email) {
            throw ValidationException::withMessages([
                'email' => ['Email addresses cannot be changed.'],
            ]);
        }

        unset($data['email']);

        $user->fill($data);
        $user->save();

        return new UserResource($user->fresh()->load(['organizations', 'cvs']));
    }

    public function completeProfile(Request $request): UserResource
    {
        $user = $request->user();

        abort_unless($user->role === UserRole::Candidate, 403, 'Only candidates can complete a candidate profile.');

        $allowedKeys = array_merge(['name'], array_keys($this->profileRules(true)));
        $data = Validator::make($request->only($allowedKeys), $this->profileRules(true))->validate();

        if (! $user->default_cv_path) {
            throw ValidationException::withMessages([
                'cv' => ['Please upload your CV to finish your profile.'],
            ]);
        }

        $user->fill($data);
        $user->profile_completed_at = now();
        $user->save();

        return new UserResource($user->fresh()->load(['organizations', 'cvs']));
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

        return new UserResource($user->load(['organizations', 'cvs']));
    }

    public function destroyAvatar(Request $request): UserResource
    {
        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->update(['avatar_path' => null]);
        }

        return new UserResource($user->load(['organizations', 'cvs']));
    }

    public function updateCv(Request $request, CloudinaryService $cloudinary): UserResource
    {
        return $this->storeCv($request, $cloudinary);
    }

    public function storeCv(Request $request, CloudinaryService $cloudinary): UserResource
    {
        $user = $request->user();

        $data = $request->validate([
            'cv' => ['required', 'file', 'mimes:pdf,doc,docx', 'max:4096'],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $file = $request->file('cv');
        $upload = $cloudinary->uploadCv($file, $user->id);

        $user->cvs()->update(['is_default' => false]);

        $cv = $user->cvs()->create([
            'name' => filled($data['name'] ?? null) ? $data['name'] : $file->getClientOriginalName(),
            'file_path' => $upload['public_id'],
            'file_version' => $upload['version'],
            'filename' => $file->getClientOriginalName(),
            'is_default' => true,
        ]);

        $user->update([
            'default_cv_path' => $cv->file_path,
            'default_cv_version' => $cv->file_version,
            'default_cv_filename' => $cv->filename,
        ]);

        return new UserResource($user->fresh()->load(['organizations', 'cvs']));
    }

    public function setDefaultCv(Request $request, CandidateCv $cv): UserResource
    {
        $user = $request->user();
        abort_unless($cv->user_id === $user->id, 404);

        $user->cvs()->update(['is_default' => false]);
        $cv->update(['is_default' => true]);

        $user->update([
            'default_cv_path' => $cv->file_path,
            'default_cv_version' => $cv->file_version,
            'default_cv_filename' => $cv->filename,
        ]);

        return new UserResource($user->fresh()->load(['organizations', 'cvs']));
    }

    public function destroyCvRecord(Request $request, CandidateCv $cv, CloudinaryService $cloudinary): UserResource
    {
        $user = $request->user();
        abort_unless($cv->user_id === $user->id, 404);

        $this->deleteStoredCvFile($cv->file_path, $cloudinary);
        $wasDefault = $cv->is_default || $user->default_cv_path === $cv->file_path;
        $cv->delete();

        if ($wasDefault) {
            $nextDefault = $user->cvs()->orderByDesc('created_at')->first();
            if ($nextDefault) {
                $nextDefault->update(['is_default' => true]);
                $user->update([
                    'default_cv_path' => $nextDefault->file_path,
                    'default_cv_version' => $nextDefault->file_version,
                    'default_cv_filename' => $nextDefault->filename,
                ]);
            } else {
                $user->update([
                    'default_cv_path' => null,
                    'default_cv_version' => null,
                    'default_cv_filename' => null,
                ]);
            }
        }

        return new UserResource($user->fresh()->load(['organizations', 'cvs']));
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
        $default = $user->default_cv_path
            ? $user->cvs()->where('file_path', $user->default_cv_path)->first()
            : null;

        if ($default) {
            return $this->destroyCvRecord($request, $default, $cloudinary);
        }

        $this->deleteCv($user, $cloudinary);

        return new UserResource($user->fresh()->load(['organizations', 'cvs']));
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

        foreach ($user->cvs as $cv) {
            $this->deleteStoredCvFile($cv->file_path, $cloudinary);
        }
        $this->deleteCv($user, $cloudinary);

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function profileRules(bool $includeName = false): array
    {
        $rules = [
            'email' => ['sometimes', 'string', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'headline' => ['nullable', 'string', 'max:255'],
            'location' => ['nullable', 'string', 'max:255'],
            'website' => ['nullable', 'url', 'max:255'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'institution' => ['nullable', 'string', 'max:255'],
            'field_of_study' => ['nullable', 'string', 'max:255'],
            'degree' => ['nullable', 'string', 'max:120'],
            'current_academic_year' => ['nullable', 'string', 'max:30'],
            'graduation_year' => ['nullable', 'integer', 'min:1990', 'max:2100'],
            'desired_internship_type' => ['nullable', Rule::enum(InternshipCategory::class)],
            'internship_availability_date' => ['nullable', 'date'],
            'internship_duration_months' => ['nullable', 'integer', 'min:1', 'max:24'],
            'technical_skills' => ['nullable', 'array', 'max:30'],
            'technical_skills.*' => ['string', 'max:100'],
            'soft_skills' => ['nullable', 'array', 'max:20'],
            'soft_skills.*' => ['string', 'max:100'],
            'languages' => ['nullable', 'array', 'max:10'],
            'languages.*.language' => ['required', 'string', 'max:80'],
            'languages.*.level' => ['required', 'string', 'max:40'],
            'academic_projects' => ['nullable', 'array', 'max:20'],
            'academic_projects.*.title' => ['required', 'string', 'max:255'],
            'academic_projects.*.description' => ['nullable', 'string', 'max:2000'],
            'academic_projects.*.link' => ['nullable', 'url', 'max:255'],
            'academic_projects.*.year' => ['nullable', 'string', 'max:20'],
            'experiences' => ['nullable', 'array', 'max:20'],
            'experiences.*.title' => ['required', 'string', 'max:255'],
            'experiences.*.organization' => ['nullable', 'string', 'max:255'],
            'experiences.*.start_date' => ['nullable', 'string', 'max:30'],
            'experiences.*.end_date' => ['nullable', 'string', 'max:30'],
            'experiences.*.description' => ['nullable', 'string', 'max:2000'],
            'github_url' => ['nullable', 'url', 'max:255'],
            'linkedin_url' => ['nullable', 'url', 'max:255'],
            'portfolio_url' => ['nullable', 'url', 'max:255'],
        ];

        if ($includeName) {
            $rules = ['name' => ['required', 'string', 'max:255']] + $rules;
        }

        return $rules;
    }

    private function deleteCv(User $user, CloudinaryService $cloudinary): void
    {
        if (! $user->default_cv_path) {
            return;
        }

        $this->deleteStoredCvFile($user->default_cv_path, $cloudinary);

        $user->update([
            'default_cv_path' => null,
            'default_cv_version' => null,
            'default_cv_filename' => null,
        ]);
    }

    private function deleteStoredCvFile(?string $path, CloudinaryService $cloudinary): void
    {
        if (! $path) {
            return;
        }

        $cloudinary->deleteCv($path);

        foreach (['local', 'public'] as $disk) {
            if (Storage::disk($disk)->exists($path)) {
                Storage::disk($disk)->delete($path);
            }
        }
    }
}
