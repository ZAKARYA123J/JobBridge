<?php

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\User;
use App\OrganizationRole;
use App\UserRole;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UserSeeder extends Seeder
{
    use WithoutModelEvents;

    /** @var array<int, string> */
    private const CANDIDATES = [
        'Youssef Benali', 'Salma Idrissi', 'Ahmed El Fassi', 'Nadia Bennani',
        'Omar Alami', 'Fatima Zahra Saidi', 'Karim Chakir', 'Amina Bouzid',
        'Mehdi Harraki', 'Sofia Amrani',
    ];

    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'admin@jobbridge.ma'],
            [
                'name' => 'Admin JobBridge',
                'password' => Hash::make('password'),
                'role' => UserRole::Admin,
            ]
        );

        $organizations = Organization::orderBy('id')->limit(4)->get();

        foreach ($organizations as $index => $organization) {
            $email = 'recruteur'.($index + 1).'@jobbridge.ma';

            $recruiter = User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => 'Recruteur '.$organization->name,
                    'password' => Hash::make('password'),
                    'role' => UserRole::Recruiter,
                ]
            );

            $organization->users()->syncWithoutDetaching([
                $recruiter->id => ['role' => OrganizationRole::Owner->value],
            ]);
        }

        foreach (self::CANDIDATES as $name) {
            $email = Str::slug($name, '.').'@example.ma';

            User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make('password'),
                    'role' => UserRole::Candidate,
                ]
            );
        }
    }
}
