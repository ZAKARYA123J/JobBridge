<?php

namespace App\Policies;

use App\Models\Application;
use App\Models\User;
use App\UserRole;

class ApplicationPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Application $application): bool
    {
        if ($application->user_id === $user->id) {
            return true;
        }

        return $user->manages($application->offer->organization);
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::Candidate || $user->isAdmin();
    }

    public function update(User $user, Application $application): bool
    {
        return $user->manages($application->offer->organization);
    }

    public function delete(User $user, Application $application): bool
    {
        return $application->user_id === $user->id;
    }

    public function downloadCv(User $user, Application $application): bool
    {
        return $this->view($user, $application);
    }
}
