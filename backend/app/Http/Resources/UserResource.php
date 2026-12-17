<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $avatarUrl = null;
        if ($this->avatar_path) {
            $avatarUrl = Str::startsWith($this->avatar_path, ['http://', 'https://', '/'])
                ? $this->avatar_path
                : Storage::disk('public')->url($this->avatar_path);
        }

        $completion = $this->role?->value === 'CANDIDATE' ? $this->profileCompletion() : null;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'headline' => $this->headline,
            'location' => $this->location,
            'website' => $this->website,
            'bio' => $this->bio,
            'avatar_url' => $avatarUrl,
            'institution' => $this->institution,
            'field_of_study' => $this->field_of_study,
            'degree' => $this->degree,
            'current_academic_year' => $this->current_academic_year,
            'graduation_year' => $this->graduation_year,
            'desired_internship_type' => $this->desired_internship_type,
            'internship_availability_date' => $this->internship_availability_date?->toDateString(),
            'internship_duration_months' => $this->internship_duration_months,
            'technical_skills' => $this->technical_skills ?? [],
            'soft_skills' => $this->soft_skills ?? [],
            'languages' => $this->languages ?? [],
            'academic_projects' => $this->academic_projects ?? [],
            'experiences' => $this->experiences ?? [],
            'github_url' => $this->github_url,
            'linkedin_url' => $this->linkedin_url,
            'portfolio_url' => $this->portfolio_url,
            'profile_completion' => $completion['percentage'] ?? null,
            'missing_profile_fields' => $completion['missing'] ?? [],
            'has_default_cv' => (bool) $this->default_cv_path,
            'default_cv_filename' => $this->default_cv_filename,
            'profile_completed' => (bool) $this->profile_completed_at,
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'role' => $this->role?->value,
            'role_label' => $this->role?->label(),
            'organizations' => OrganizationResource::collection($this->whenLoaded('organizations')),
            'cvs' => CandidateCvResource::collection($this->whenLoaded('cvs')),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
