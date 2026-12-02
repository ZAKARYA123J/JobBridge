<?php

namespace App\Policies;

use App\Models\Organization;
use App\Models\User;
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
        return $user->role === UserRole::Recruiter || $user->isAdmin();
    }

    public function update(User $user, Organization $organization): bool
    {
        return $user->manages($organization);
    }
}
