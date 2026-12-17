<?php

namespace Database\Factories;

use App\ContractType;
use App\ExperienceLevel;
use App\Models\City;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\Sector;
use App\Models\TrainingDetail;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\WorkMode;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Offer>
 */
class OfferFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = fake()->unique()->jobTitle();

        return [
            'organization_id' => Organization::factory(),
            'type' => OfferType::Job,
            'title' => $title,
            'slug' => Offer::generateSlug($title),
            'summary' => fake()->sentence(),
            'description' => fake()->paragraphs(3, true),
            'contract_type' => fake()->randomElement(ContractType::cases()),
            'work_mode' => fake()->randomElement(WorkMode::cases()),
            'experience' => fake()->randomElement(ExperienceLevel::cases()),
            'pay_min' => fake()->numberBetween(4000, 8000),
            'pay_max' => fake()->numberBetween(9000, 18000),
            'pay_period' => PayPeriod::Month,
            'city_id' => City::factory(),
            'sector_id' => Sector::factory(),
            'career_page' => false,
            'is_demo' => false,
            'status' => OfferStatus::Published,
            'published_at' => now()->subDays(fake()->numberBetween(1, 30)),
        ];
    }

    public function draft(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => OfferStatus::Draft,
            'published_at' => null,
        ]);
    }

    public function closed(): static
    {
        return $this->state(fn (array $attributes): array => ['status' => OfferStatus::Closed]);
    }

    public function internship(): static
    {
        return $this->state(fn (array $attributes): array => [
            'type' => OfferType::Internship,
            'contract_type' => ContractType::Internship,
            'experience' => ExperienceLevel::None,
            'pay_min' => fake()->numberBetween(2000, 4000),
            'pay_max' => fake()->numberBetween(5000, 8000),
            'duration_months' => fake()->numberBetween(2, 12),
        ]);
    }

    public function training(): static
    {
        return $this->state(fn (array $attributes): array => [
            'type' => OfferType::Training,
            'contract_type' => null,
            'pay_min' => null,
            'pay_max' => null,
            'pay_period' => null,
        ])->afterCreating(function (Offer $offer): void {
            $offer->trainingDetail()->create(TrainingDetail::factory()->make()->toArray());
        });
    }
}
