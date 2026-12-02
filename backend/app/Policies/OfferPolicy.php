<?php

namespace App\Policies;

use App\Models\Offer;
use App\Models\User;
use App\UserRole;

class OfferPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Offer $offer): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::Recruiter || $user->isAdmin();
    }

    public function update(User $user, Offer $offer): bool
    {
        return $user->manages($offer->organization);
    }

    public function delete(User $user, Offer $offer): bool
    {
        return $user->manages($offer->organization);
    }

    public function updateStatus(User $user, Offer $offer): bool
    {
        return $user->manages($offer->organization);
    }
}
