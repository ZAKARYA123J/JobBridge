<?php

namespace Database\Factories;

use App\ApplicationStatus;
use App\Models\Application;
use App\Models\Offer;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Application>
 */
class ApplicationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'offer_id' => Offer::factory(),
            'user_id' => User::factory(),
            'cv_path' => 'cvs/sample-cv.pdf',
            'cover_letter' => fake()->paragraph(),
            'status' => ApplicationStatus::Pending,
        ];
    }

    public function reviewed(): static
    {
        return $this->state(fn (array $attributes): array => ['status' => ApplicationStatus::Reviewed]);
    }

    public function shortlisted(): static
    {
        return $this->state(fn (array $attributes): array => ['status' => ApplicationStatus::Shortlisted]);
    }

    public function rejected(): static
    {
        return $this->state(fn (array $attributes): array => ['status' => ApplicationStatus::Rejected]);
    }
}
