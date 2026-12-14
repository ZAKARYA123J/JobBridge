<?php

namespace App\Policies;

use App\Models\Organization;
use App\Models\User;
use App\OrganizationRole;
use App\UserRole;

class OrganizationPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Organization $organization): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        return $user->role === UserRole::Recruiter && ! $user->organizations()->exists();
    }

    public function update(User $user, Organization $organization): bool
    {
        return $user->manages($organization);
    }

    public function manageMembers(User $user, Organization $organization): bool
    {
        if ($user->isAdmin()) {
            return true;
        }

        return $user->organizations()
            ->whereKey($organization->getKey())
            ->wherePivot('role', OrganizationRole::Owner->value)
            ->exists();
    }
}
