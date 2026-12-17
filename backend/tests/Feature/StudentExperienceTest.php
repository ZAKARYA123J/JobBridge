<?php

namespace Tests\Feature;

use App\EducationLevel;
use App\InternshipCategory;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OfferStatus;
use App\Services\CloudinaryService;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;
use Tests\TestCase;

class StudentExperienceTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_can_update_advanced_student_profile_and_see_completion(): void
    {
        $candidate = User::factory()->candidate()->create();
        Sanctum::actingAs($candidate);

        $response = $this->putJson('/api/profile', [
            'name' => $candidate->name,
            'phone' => '+212600000000',
            'headline' => 'Computer science student',
            'location' => 'Casablanca',
            'bio' => 'Passionate about web development.',
            'institution' => 'ENSA Casablanca',
            'field_of_study' => 'Computer science',
            'degree' => 'Ingénieur',
            'current_academic_year' => '4th year',
            'graduation_year' => 2027,
            'desired_internship_type' => 'PFE',
            'internship_availability_date' => '2027-02-01',
            'internship_duration_months' => 6,
            'technical_skills' => ['Laravel', 'React'],
            'soft_skills' => ['Teamwork'],
            'languages' => [['language' => 'French', 'level' => 'ADVANCED']],
            'academic_projects' => [['title' => 'JobBridge clone', 'description' => 'Recruitment app', 'link' => 'https://example.com', 'year' => '2026']],
            'experiences' => [['title' => 'Intern', 'organization' => 'Atlas Tech', 'start_date' => '2025', 'end_date' => '2025', 'description' => 'Built APIs']],
            'github_url' => 'https://github.com/candidate',
            'linkedin_url' => 'https://linkedin.com/in/candidate',
            'portfolio_url' => 'https://candidate.example.com',
        ])->assertOk();

        $response->assertJsonPath('data.institution', 'ENSA Casablanca')
            ->assertJsonPath('data.desired_internship_type', 'PFE')
            ->assertJsonPath('data.technical_skills.0', 'Laravel')
            ->assertJsonPath('data.languages.0.language', 'French');

        $this->assertGreaterThan(50, $response->json('data.profile_completion'));
        $this->assertContains('cv', $response->json('data.missing_profile_fields'));

        $candidate->refresh();
        $this->assertSame(['Laravel', 'React'], $candidate->technical_skills);
        $this->assertSame(2027, $candidate->graduation_year);
    }

    public function test_candidate_can_manage_multiple_cvs_and_set_the_default(): void
    {
        $candidate = User::factory()->candidate()->create();
        Sanctum::actingAs($candidate);

        $counter = 0;
        $this->mock(CloudinaryService::class, function (MockInterface $mock) use (&$counter): void {
            $mock->shouldReceive('uploadCv')->twice()->andReturnUsing(function () use (&$counter): array {
                $counter++;

                return [
                    'public_id' => "jobbridge/profile-cvs/cv-{$counter}.pdf",
                    'version' => 100 + $counter,
                    'secure_url' => "https://res.cloudinary.com/demo/raw/upload/jobbridge/profile-cvs/cv-{$counter}.pdf",
                    'resource_type' => 'raw',
                ];
            });
            $mock->shouldReceive('deleteCv')->once();
        });

        $this->post('/api/profile/cvs', [
            'cv' => UploadedFile::fake()->create('first.pdf', 100, 'application/pdf'),
            'name' => 'First CV',
        ])->assertOk();

        $second = $this->post('/api/profile/cvs', [
            'cv' => UploadedFile::fake()->create('second.pdf', 100, 'application/pdf'),
            'name' => 'Second CV',
        ])->assertOk();

        $cvs = $second->json('data.cvs');
        $this->assertCount(2, $cvs);
        $this->assertTrue(collect($cvs)->firstWhere('name', 'Second CV')['is_default']);

        $firstCv = collect($cvs)->firstWhere('name', 'First CV');
        $this->putJson('/api/profile/cvs/'.$firstCv['id'].'/default')
            ->assertOk()
            ->assertJsonPath('data.default_cv_filename', 'first.pdf');

        $this->deleteJson('/api/profile/cvs/'.$firstCv['id'])->assertOk();
        $this->assertCount(1, $candidate->fresh()->cvs);
    }

    public function test_candidate_can_apply_with_a_selected_cv_and_screening_answers(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('cvs/alternate.pdf', 'alternate cv');
        $candidate = User::factory()->candidate()->create();
        $cv = $candidate->cvs()->create([
            'name' => 'Alternate CV',
            'file_path' => 'cvs/alternate.pdf',
            'filename' => 'alternate.pdf',
            'is_default' => true,
        ]);
        $candidate->update(['default_cv_path' => $cv->file_path, 'default_cv_filename' => $cv->filename]);

        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
            'screening_questions' => ['Why this internship?', 'When can you start?'],
        ]);
        $this->mock(CloudinaryService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('cvUrl')->andReturn(null);
        });
        Sanctum::actingAs($candidate);

        $this->postJson('/api/applications/'.$offer->id, [
            'cv_id' => $cv->id,
            'cover_letter' => 'I am very motivated.',
            'answers' => ['I love backend work', 'Immediately'],
        ])->assertCreated()
            ->assertJsonPath('data.answers.0', 'I love backend work')
            ->assertJsonPath('data.status_history.0.to_status', 'PENDING');

        $this->assertDatabaseHas('applications', [
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
            'cv_filename' => 'alternate.pdf',
        ]);
    }

    public function test_internship_filters_and_recommendation_endpoints(): void
    {
        $organization = Organization::factory()->create();
        $pfe = Offer::factory()->internship()->create([
            'organization_id' => $organization->id,
            'title' => 'PFE Laravel Intern',
            'internship_category' => InternshipCategory::Pfe,
            'education_level' => EducationLevel::Bac5,
            'duration_months' => 6,
            'is_paid' => true,
            'start_date' => now()->addMonth()->toDateString(),
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Offer::factory()->internship()->create([
            'organization_id' => $organization->id,
            'title' => 'Observation Intern',
            'internship_category' => InternshipCategory::Observation,
            'education_level' => EducationLevel::Bac2,
            'duration_months' => 1,
            'is_paid' => false,
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $response = $this->getJson('/api/offers?'.http_build_query([
            'type' => 'INTERNSHIP',
            'internship_category' => 'PFE',
            'education_level' => 'BAC5',
            'is_paid' => 1,
            'duration_min' => 4,
            'duration_max' => 8,
        ]))->assertOk();

        $this->assertSame([$pfe->id], collect($response->json('data'))->pluck('id')->all());

        $this->getJson('/api/offers/'.$pfe->id.'/similar')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson('/api/offers/recommended?type=INTERNSHIP')
            ->assertOk()
            ->assertJsonFragment(['id' => $pfe->id]);
    }
}
