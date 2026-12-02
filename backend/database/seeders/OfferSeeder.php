<?php

namespace Database\Seeders;

use App\ContractType;
use App\ExperienceLevel;
use App\Models\City;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\Sector;
use App\Models\Skill;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\TrainingFormat;
use App\TrainingLevel;
use App\WorkMode;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class OfferSeeder extends Seeder
{
    use WithoutModelEvents;

    /** @var array<int, string> */
    private const TITLES = [
        'Développeur Backend PHP/Laravel',
        'Développeur Frontend React',
        'Développeur Full Stack JavaScript',
        'Ingénieur DevOps',
        'Data Analyst',
        'Data Scientist',
        'Responsable IT',
        'Administrateur Réseau et Systèmes',
        'Développeur Mobile Flutter',
        'Expert Cybersécurité',
        'Chef de Projet Digital',
        'Designer UX/UI',
        'Analyste Fonctionnel',
        'Testeur QA Logiciel',
        'Consultant SAP',
        'Chargé de Support Client',
        'Chargé de Recrutement',
        'Responsable Marketing Digital',
        'Spécialiste SEO/SEM',
        'Gestionnaire de Réseaux Sociaux',
        'Contable Généraliste',
        'Contrôleur de Gestion',
        'Analyste Financier',
        'Chargé d’Affaires Banque',
        'Conseiller Clientèle',
        'Responsable Commercial',
        'Chargé de Logistique',
        'Responsable Chaîne d’Approvisionnement',
        'Ingénieur Industrialisation',
        'Technicien de Maintenance',
        'Médecin Généraliste',
        'Infirmier(ère) de Santé Publique',
        'Pharmacien(ne) Responsable',
        'Professeur de Mathématiques',
        'Formateur(trice) en Développement Web',
        'Chargé de Formation Professionnelle',
        'Architecte',
        'Conducteur de Travaux',
        'Responsable Qualité',
        'Technicien Agricole',
        'Responsable Tourisme',
        'Réceptionniste Hôtel',
        'Formation Développeur Web Full Stack',
        'Formation Data Analyst',
        'Formation en Cybersécurité',
        'Formation Gestion de Projet Agile',
        'Formation Marketing Digital',
    ];

    public function run(): void
    {
        $organizations = Organization::orderBy('id')->get();
        $cities = City::orderBy('id')->get();
        $sectors = Sector::orderBy('id')->get();
        $skillIds = Skill::pluck('id')->all();
        $existingSlugs = Offer::withTrashed()->pluck('slug')->all();

        foreach (self::TITLES as $index => $title) {
            $slug = Str::slug($title);
            if (in_array($slug, $existingSlugs, true)) {
                continue;
            }

            $isTraining = str_starts_with($title, 'Formation');
            $status = $index % 13 === 0 ? OfferStatus::Draft : ($index % 17 === 0 ? OfferStatus::Closed : OfferStatus::Published);
            $organization = $organizations[$index % $organizations->count()];
            $city = $cities[$index % $cities->count()];
            $sector = $sectors[$index % $sectors->count()];

            $offer = Offer::factory()->create([
                'organization_id' => $organization->id,
                'title' => $title,
                'slug' => $slug,
                'type' => $isTraining ? OfferType::Training : OfferType::Job,
                'summary' => fake()->sentence(12),
                'description' => fake()->paragraphs(4, true),
                'contract_type' => $isTraining ? null : fake()->randomElement(ContractType::cases()),
                'work_mode' => fake()->randomElement(WorkMode::cases()),
                'experience' => $isTraining ? ExperienceLevel::None : fake()->randomElement(ExperienceLevel::cases()),
                'pay_min' => $isTraining ? null : fake()->numberBetween(4000, 12000),
                'pay_max' => $isTraining ? null : fake()->numberBetween(13000, 25000),
                'pay_period' => $isTraining ? null : PayPeriod::Month,
                'duration_months' => $isTraining ? fake()->numberBetween(2, 12) : null,
                'city_id' => $city->id,
                'sector_id' => $sector->id,
                'status' => $status,
                'published_at' => $status === OfferStatus::Draft ? null : now()->subDays($index + 1),
                'expires_at' => $status === OfferStatus::Published ? now()->addDays(15 + ($index % 60)) : null,
                'is_demo' => true,
            ]);

            if ($skillIds !== []) {
                $offer->skills()->sync(fake()->randomElements($skillIds, min(5, count($skillIds))));
            }

            if ($isTraining) {
                $offer->trainingDetail()->create([
                    'provider' => $organization->name,
                    'format' => fake()->randomElement(TrainingFormat::cases()),
                    'level' => fake()->randomElement(TrainingLevel::cases()),
                    'duration_hours' => fake()->numberBetween(40, 400),
                    'price' => fake()->randomFloat(2, 0, 9000),
                    'is_free' => $index % 2 === 0,
                    'certificate' => true,
                    'start_date' => now()->addDays(15),
                    'end_date' => now()->addDays(90),
                    'enrollment_url' => $organization->website,
                ]);
            }
        }
    }
}
