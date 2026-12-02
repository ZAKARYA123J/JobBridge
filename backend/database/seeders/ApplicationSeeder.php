<?php

namespace Database\Seeders;

use App\ApplicationStatus;
use App\Models\Application;
use App\Models\Offer;
use App\Models\SavedOffer;
use App\Models\User;
use App\OfferStatus;
use App\UserRole;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class ApplicationSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $candidates = User::where('role', UserRole::Candidate)->get();
        $offers = Offer::where('status', OfferStatus::Published)->get();

        if ($candidates->isEmpty() || $offers->isEmpty()) {
            return;
        }

        $existingApplications = Application::select('user_id', 'offer_id')
            ->get()
            ->map(fn (Application $application): string => $application->user_id.':'.$application->offer_id)
            ->all();

        $existingSaves = SavedOffer::select('user_id', 'offer_id')
            ->get()
            ->map(fn (SavedOffer $savedOffer): string => $savedOffer->user_id.':'.$savedOffer->offer_id)
            ->all();

        foreach ($candidates as $candidateIndex => $candidate) {
            foreach (range(0, 2) as $offset) {
                $offer = $offers[($candidateIndex * 3 + $offset) % $offers->count()];
                $key = $candidate->id.':'.$offer->id;

                if (in_array($key, $existingApplications, true)) {
                    continue;
                }

                Application::create([
                    'offer_id' => $offer->id,
                    'user_id' => $candidate->id,
                    'cv_path' => 'cvs/demo-cv.pdf',
                    'cover_letter' => fake()->paragraph(),
                    'status' => fake()->randomElement([
                        ApplicationStatus::Pending,
                        ApplicationStatus::Pending,
                        ApplicationStatus::Reviewed,
                        ApplicationStatus::Shortlisted,
                        ApplicationStatus::Rejected,
                    ]),
                ]);
            }

            foreach (range(0, 1) as $offset) {
                $offer = $offers[($candidateIndex + $offset * 4) % $offers->count()];
                $key = $candidate->id.':'.$offer->id;

                if (in_array($key, $existingSaves, true)) {
                    continue;
                }

                SavedOffer::create(['user_id' => $candidate->id, 'offer_id' => $offer->id]);
            }
        }
    }
}
