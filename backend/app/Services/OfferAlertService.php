<?php

namespace App\Services;

use App\Models\Offer;
use App\Models\SavedSearch;
use App\Notifications\DatabaseNotifier;
use App\UserRole;

class OfferAlertService
{
    public function notifyPublished(Offer $offer): void
    {
        $offer->loadMissing(['organization.followers', 'city', 'sector', 'skills']);

        $organization = $offer->organization;
        if ($organization) {
            foreach ($organization->followers as $follower) {
                if ($follower->role !== UserRole::Candidate) {
                    continue;
                }

                DatabaseNotifier::send(
                    $follower,
                    'New opportunity from '.$organization->name,
                    $organization->name.' published "'.$offer->title.'".',
                    '/offers/'.$offer->id,
                    'company',
                    ['offer_id' => $offer->id, 'organization_id' => $organization->id],
                );
            }
        }

        $searches = SavedSearch::query()
            ->where('alerts_enabled', true)
            ->with('user')
            ->get();

        foreach ($searches as $savedSearch) {
            if (! $savedSearch->user || $savedSearch->user->role !== UserRole::Candidate) {
                continue;
            }

            if ($savedSearch->filters && $this->matches($offer, $savedSearch->filters)) {
                $savedSearch->update(['last_notified_at' => now()]);

                DatabaseNotifier::send(
                    $savedSearch->user,
                    'New offer matching "'.$savedSearch->name.'"',
                    $offer->title.' at '.($organization?->name ?? 'JobBridge').' matches your saved search.',
                    '/offers/'.$offer->id,
                    'saved_search',
                    ['offer_id' => $offer->id, 'saved_search_id' => $savedSearch->id],
                );
            }
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function matches(Offer $offer, array $filters): bool
    {
        $type = $filters['type'] ?? null;
        if ($type && $offer->type?->value !== $type) {
            return false;
        }

        foreach (['city_id', 'sector_id', 'contract_type', 'work_mode', 'experience', 'internship_category', 'education_level'] as $field) {
            $value = $filters[$field] ?? null;
            if ($value === null || $value === '') {
                continue;
            }

            $actual = $offer->{$field};
            $actualValue = is_object($actual) && property_exists($actual, 'value') ? $actual->value : $actual;
            if ((string) $actualValue !== (string) $value) {
                return false;
            }
        }

        if (! empty($filters['organization_id']) && (int) $offer->organization_id !== (int) $filters['organization_id']) {
            return false;
        }

        if (! empty($filters['min_salary']) && (float) ($offer->pay_max ?? 0) < (float) $filters['min_salary']) {
            return false;
        }

        if (! empty($filters['skills']) && is_array($filters['skills'])) {
            $offerSkillIds = $offer->skills->pluck('id')->map(fn ($id) => (int) $id)->all();
            $wanted = array_map('intval', $filters['skills']);
            if (! array_intersect($wanted, $offerSkillIds)) {
                return false;
            }
        }

        $query = trim((string) ($filters['q'] ?? ''));
        if ($query !== '') {
            $haystack = mb_strtolower(implode(' ', [
                $offer->title,
                $offer->summary,
                $offer->description,
                $offer->organization?->name,
            ]));
            if (! str_contains($haystack, mb_strtolower($query))) {
                return false;
            }
        }

        return true;
    }
}
