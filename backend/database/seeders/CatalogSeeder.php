<?php

namespace Database\Seeders;

use App\Models\City;
use App\Models\Organization;
use App\Models\Sector;
use App\Models\Skill;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CatalogSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * @var array<int, array{fr: string, ar: string}>
     */
    private const CITIES = [
        ['fr' => 'Casablanca', 'ar' => 'الدار البيضاء'],
        ['fr' => 'Rabat', 'ar' => 'الرباط'],
        ['fr' => 'Marrakech', 'ar' => 'مراكش'],
        ['fr' => 'Fès', 'ar' => 'فاس'],
        ['fr' => 'Tanger', 'ar' => 'طنجة'],
        ['fr' => 'Agadir', 'ar' => 'أكادير'],
        ['fr' => 'Meknès', 'ar' => 'مكناس'],
        ['fr' => 'Oujda', 'ar' => 'وجدة'],
        ['fr' => 'Kénitra', 'ar' => 'القنيطرة'],
        ['fr' => 'Tétouan', 'ar' => 'تطوان'],
        ['fr' => 'Salé', 'ar' => 'سلا'],
        ['fr' => 'Essaouira', 'ar' => 'الصويرة'],
        ['fr' => 'Laayoune', 'ar' => 'العيون'],
        ['fr' => 'Dakhla', 'ar' => 'الدخلة'],
        ['fr' => 'Beni Mellal', 'ar' => 'بني ملال'],
    ];

    /**
     * @var array<int, array{fr: string, ar: string}>
     */
    private const SECTORS = [
        ['fr' => 'Informatique & Télécommunications', 'ar' => 'تكنولوجيا المعلومات والاتصالات'],
        ['fr' => 'Banque & Finance', 'ar' => 'البنوك والمالية'],
        ['fr' => 'Santé & Pharmacie', 'ar' => 'الصحة والصيدلة'],
        ['fr' => 'Éducation & Formation', 'ar' => 'التعليم والتكوين'],
        ['fr' => 'Industrie & Production', 'ar' => 'الصناعة والإنتاج'],
        ['fr' => 'Commerce & Distribution', 'ar' => 'التجارة والتوزيع'],
        ['fr' => 'BTP & Immobilier', 'ar' => 'البناء والعقارات'],
        ['fr' => 'Tourisme & Hôtellerie', 'ar' => 'السياحة والفنادق'],
        ['fr' => 'Transport & Logistique', 'ar' => 'النقل واللوجستيك'],
        ['fr' => 'Marketing & Communication', 'ar' => 'التسويق والتواصل'],
        ['fr' => 'Ressources Humaines', 'ar' => 'الموارد البشرية'],
        ['fr' => 'Énergie & Environnement', 'ar' => 'الطاقة والبيئة'],
        ['fr' => 'Agriculture', 'ar' => 'الفلاحة'],
        ['fr' => 'Services aux entreprises', 'ar' => 'خدمات الشركات'],
    ];

    /** @var array<int, string> */
    private const SKILLS = [
        'PHP', 'Laravel', 'React', 'JavaScript', 'TypeScript', 'Node.js', 'Python', 'Java',
        'SQL', 'MySQL', 'PostgreSQL', 'Docker', 'AWS', 'Git', 'Figma', 'HTML/CSS',
        'Symfony', 'Angular', 'Vue.js', 'Excel', 'SAP', 'Français', 'English', 'Arabic',
        'Marketing digital', 'SEO', 'Gestion de projet', 'Agile/Scrum', 'Comptabilité',
        'Vente', 'Service client', 'Data Analysis', 'Machine Learning', 'Cybersécurité',
        'Réseaux', 'Android', 'iOS', 'Flutter', '.NET', 'WordPress',
    ];

    /** @var array<int, array<string, string>> */
    private const ORGANIZATIONS = [
        [
            'name' => 'Atlas Tech',
            'description' => 'Editrice de logiciels et plateforme digitale basée à Casablanca, accompagnant les entreprises dans leur transformation numérique.',
            'website' => 'https://atlastech.ma',
            'email' => 'contact@atlastech.ma',
            'phone' => '+212 22 45 67 89',
            'address' => 'Boulevard Ghandi, Casablanca',
        ],
        [
            'name' => 'Maroc Digital',
            'description' => 'Agence digitale spécialisée en développement web, design UX et marketing en ligne.',
            'website' => 'https://marocdigital.ma',
            'email' => 'recrutement@marocdigital.ma',
            'phone' => '+212 37 77 12 34',
            'address' => 'Rue Al Massira, Rabat',
        ],
        [
            'name' => 'Banque Atlas',
            'description' => 'Groupe bancaire marocain proposant une large gamme de services financiers aux particuliers et aux entreprises.',
            'website' => 'https://banqueatlas.ma',
            'email' => 'careers@banqueatlas.ma',
            'phone' => '+212 21 88 90 00',
            'address' => 'Avenue des Nations Unies, Casablanca',
        ],
        [
            'name' => 'Sahara Energy',
            'description' => 'Acteur des énergies renouvelables engagé dans le développement de projets solaires et éoliens au Maroc.',
            'website' => 'https://saharaenergy.ma',
            'email' => 'rh@saharaenergy.ma',
            'phone' => '+212 28 44 55 66',
            'address' => 'Zone Industrielle, Oujda',
        ],
        [
            'name' => 'Clinique Essalam',
            'description' => 'Établissement de santé privé offrant des soins de qualité et des formations médicales continues.',
            'website' => 'https://cliniqueessalam.ma',
            'email' => 'emplois@cliniqueessalam.ma',
            'phone' => '+212 24 33 22 11',
            'address' => 'Rue Hassan II, Marrakech',
        ],
        [
            'name' => 'Ocean Logistics',
            'description' => 'Société de transport et de logistique connectant le Maroc aux marchés internationaux.',
            'website' => 'https://oceanlogistics.ma',
            'email' => 'recrutement@oceanlogistics.ma',
            'phone' => '+212 39 66 55 44',
            'address' => 'Port de Tanger Med, Tanger',
        ],
        [
            'name' => 'Ecole Horizon',
            'description' => 'Groupe éducatif proposant des formations professionnelles et des programmes de certification.',
            'website' => 'https://ecolehorizon.ma',
            'email' => 'contact@ecolehorizon.ma',
            'phone' => '+212 55 67 89 01',
            'address' => 'Avenue Mohammed V, Fès',
        ],
        [
            'name' => 'Green Fields',
            'description' => 'Entreprise agroalimentaire innovante spécialisée dans la production durable et l’export.',
            'website' => 'https://greenfields.ma',
            'email' => 'rh@greenfields.ma',
            'phone' => '+212 23 45 67 80',
            'address' => 'Zone Agricole, Agadir',
        ],
    ];

    public function run(): void
    {
        foreach (self::CITIES as $city) {
            City::updateOrCreate(
                ['slug' => Str::slug($city['fr'])],
                ['name_fr' => $city['fr'], 'name_ar' => $city['ar']]
            );
        }

        foreach (self::SECTORS as $sector) {
            Sector::updateOrCreate(
                ['slug' => Str::slug($sector['fr'])],
                ['name_fr' => $sector['fr'], 'name_ar' => $sector['ar']]
            );
        }

        foreach (self::SKILLS as $skill) {
            Skill::updateOrCreate(
                ['slug' => Str::slug($skill)],
                ['name' => $skill]
            );
        }

        foreach (self::ORGANIZATIONS as $organization) {
            Organization::updateOrCreate(
                ['slug' => Str::slug($organization['name'])],
                [...$organization, 'verified' => true]
            );
        }
    }
}
