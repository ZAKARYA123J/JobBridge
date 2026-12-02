<?php

namespace Database\Factories;

use App\Models\TrainingDetail;
use App\TrainingFormat;
use App\TrainingLevel;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TrainingDetail>
 */
class TrainingDetailFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'provider' => fake()->company(),
            'format' => fake()->randomElement(TrainingFormat::cases()),
            'level' => fake()->randomElement(TrainingLevel::cases()),
            'duration_hours' => fake()->numberBetween(20, 300),
            'price' => fake()->randomFloat(2, 0, 12000),
            'is_free' => false,
            'certificate' => fake()->boolean(70),
            'start_date' => fake()->dateTimeBetween('now', '+2 months'),
            'end_date' => fake()->dateTimeBetween('+2 months', '+6 months'),
            'enrollment_url' => fake()->url(),
        ];
    }
}
