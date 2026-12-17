<?php

namespace App\Models;

use App\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'name', 'email', 'password', 'role', 'phone', 'headline', 'location', 'website', 'bio',
    'avatar_path', 'default_cv_path', 'default_cv_version', 'default_cv_filename', 'profile_completed_at',
    'institution', 'field_of_study', 'degree', 'current_academic_year', 'graduation_year',
    'desired_internship_type', 'internship_availability_date', 'internship_duration_months',
    'technical_skills', 'soft_skills', 'languages', 'academic_projects', 'experiences',
    'github_url', 'linkedin_url', 'portfolio_url',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'profile_completed_at' => 'datetime',
            'graduation_year' => 'integer',
            'internship_availability_date' => 'date',
            'internship_duration_months' => 'integer',
            'technical_skills' => 'array',
            'soft_skills' => 'array',
            'languages' => 'array',
            'academic_projects' => 'array',
            'experiences' => 'array',
        ];
    }

    public function organizations(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class)->withPivot('role')->withTimestamps();
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function savedOffers(): BelongsToMany
    {
        return $this->belongsToMany(Offer::class, 'saved_offers')->withTimestamps();
    }

    public function candidateConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'candidate_id');
    }

    public function recruiterConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'recruiter_id');
    }

    public function sentMessages(): HasMany
    {
        return $this->hasMany(Message::class, 'sender_id');
    }

    public function cvs(): HasMany
    {
        return $this->hasMany(CandidateCv::class);
    }

    public function savedSearches(): HasMany
    {
        return $this->hasMany(SavedSearch::class);
    }

    public function followedOrganizations(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'organization_follows')->withTimestamps();
    }

    /**
     * @return array{percentage: int, missing: array<int, string>}
     */
    public function profileCompletion(): array
    {
        $checks = [
            'name' => filled($this->name),
            'phone' => filled($this->phone),
            'headline' => filled($this->headline),
            'location' => filled($this->location),
            'bio' => filled($this->bio),
            'avatar' => filled($this->avatar_path),
            'cv' => filled($this->default_cv_path),
            'institution' => filled($this->institution),
            'field_of_study' => filled($this->field_of_study),
            'degree' => filled($this->degree),
            'current_academic_year' => filled($this->current_academic_year),
            'graduation_year' => filled($this->graduation_year),
            'desired_internship_type' => filled($this->desired_internship_type),
            'internship_availability_date' => filled($this->internship_availability_date),
            'technical_skills' => ! empty($this->technical_skills),
            'soft_skills' => ! empty($this->soft_skills),
            'languages' => ! empty($this->languages),
            'professional_links' => filled($this->github_url) || filled($this->linkedin_url) || filled($this->portfolio_url),
        ];

        $total = count($checks);
        $completed = count(array_filter($checks));
        $percentage = $total > 0 ? (int) round(($completed / $total) * 100) : 0;

        return [
            'percentage' => $percentage,
            'missing' => array_keys(array_filter($checks, fn (bool $passed): bool => ! $passed)),
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    public function manages(Organization $organization): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        return $this->organizations()->whereKey($organization->getKey())->exists();
    }
}
