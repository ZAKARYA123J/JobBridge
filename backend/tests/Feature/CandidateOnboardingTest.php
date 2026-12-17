<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Offer;
use App\Models\User;
use App\Services\CloudinaryService;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Mockery\MockInterface;
use Tests\TestCase;

class CandidateOnboardingTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
    }

    public function test_candidate_registration_starts_with_an_incomplete_profile(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Salma Idrissi',
            'email' => 'salma@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'CANDIDATE',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.profile_completed', false)
            ->assertJsonPath('data.has_default_cv', false);
    }

    public function test_candidate_cannot_finish_profile_without_a_saved_cv(): void
    {
        $candidate = User::factory()->candidate()->create();

        $this->actingAs($candidate, 'sanctum')
            ->postJson('/api/profile/complete', ['name' => 'Salma Idrissi'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cv');
    }

    public function test_candidate_can_upload_a_cv_and_complete_the_profile(): void
    {
        $candidate = User::factory()->candidate()->create();

        $this->mock(CloudinaryService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('uploadCv')->once()->andReturn([
                'public_id' => 'jobbridge/profile-cvs/user-1-cv.pdf',
                'version' => 123,
                'secure_url' => 'https://res.cloudinary.com/demo/raw/upload/v123/jobbridge/profile-cvs/user-1-cv.pdf',
                'resource_type' => 'raw',
            ]);
        });

        $this->actingAs($candidate, 'sanctum')
            ->post('/api/profile/cv', [
                'cv' => UploadedFile::fake()->create('resume.pdf', 100, 'application/pdf'),
            ])
            ->assertOk()
            ->assertJsonPath('data.has_default_cv', true);

        $this->actingAs($candidate, 'sanctum')
            ->postJson('/api/profile/complete', [
                'name' => 'Salma Idrissi',
                'headline' => 'Full stack developer',
            ])
            ->assertOk()
            ->assertJsonPath('data.profile_completed', true);

        $this->assertDatabaseHas('users', [
            'id' => $candidate->id,
            'default_cv_path' => 'jobbridge/profile-cvs/user-1-cv.pdf',
            'headline' => 'Full stack developer',
        ]);
        $this->assertNotNull($candidate->fresh()->profile_completed_at);
    }

    public function test_applying_uses_the_saved_cv_and_stores_the_recorded_video(): void
    {
        $candidate = User::factory()->candidate()->create([
            'default_cv_path' => 'jobbridge/profile-cvs/user-1-cv.pdf',
            'default_cv_version' => 123,
            'default_cv_filename' => 'resume.pdf',
        ]);
        $offer = Offer::factory()->create();

        $this->mock(CloudinaryService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('cvUrl')->once()->andReturn('https://res.cloudinary.com/demo/raw/upload/v123/jobbridge/profile-cvs/user-1-cv.pdf');
            $mock->shouldReceive('copyCv')->once()->andReturn([
                'public_id' => 'jobbridge/application-cvs/user-1-copy.pdf',
                'version' => 456,
                'secure_url' => 'https://res.cloudinary.com/demo/raw/upload/v456/jobbridge/application-cvs/user-1-copy.pdf',
                'resource_type' => 'raw',
            ]);
            $mock->shouldReceive('uploadVideo')->once()->andReturn([
                'public_id' => 'jobbridge/application-videos/user-1-intro.webm',
                'version' => 789,
                'secure_url' => 'https://res.cloudinary.com/demo/video/upload/v789/jobbridge/application-videos/user-1-intro.webm',
                'resource_type' => 'video',
            ]);
        });

        $response = $this->actingAs($candidate, 'sanctum')
            ->post("/api/applications/{$offer->id}", [
                'cover_letter' => 'I would love to join your team.',
                'video' => UploadedFile::fake()->create('intro.webm', 128, 'video/webm'),
            ]);

        $response->assertCreated()
            ->assertJsonPath('data.has_video', true);

        $application = Application::where('offer_id', $offer->id)->firstOrFail();
        $this->assertSame(url('/api/applications/'.$application->id.'/video'), $response->json('data.video_url'));

        $this->assertDatabaseHas('applications', [
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
            'cv_path' => 'jobbridge/application-cvs/user-1-copy.pdf',
            'cv_version' => 456,
            'cv_filename' => 'resume.pdf',
            'video_path' => 'jobbridge/application-videos/user-1-intro.webm',
            'video_version' => 789,
            'video_filename' => 'intro.webm',
        ]);
    }

    public function test_application_can_be_submitted_without_an_intro_video(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('cvs/saved-cv.pdf', 'saved cv contents');
        $candidate = User::factory()->candidate()->create([
            'default_cv_path' => 'cvs/saved-cv.pdf',
            'default_cv_filename' => 'saved-cv.pdf',
        ]);
        $offer = Offer::factory()->create();

        $this->actingAs($candidate, 'sanctum')
            ->postJson("/api/applications/{$offer->id}", [
                'cover_letter' => 'Hello',
            ])
            ->assertCreated()
            ->assertJsonPath('data.has_video', false)
            ->assertJsonPath('data.status', 'PENDING');

        $this->assertDatabaseHas('applications', [
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
            'video_path' => null,
        ]);
    }

    public function test_application_requires_a_saved_cv(): void
    {
        $candidate = User::factory()->candidate()->create([
            'default_cv_path' => null,
        ]);
        $offer = Offer::factory()->create();

        $this->actingAs($candidate, 'sanctum')
            ->post("/api/applications/{$offer->id}", [
                'video' => UploadedFile::fake()->create('intro.webm', 128, 'video/webm'),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cv');
    }
}
