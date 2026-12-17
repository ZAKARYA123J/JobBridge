<?php

namespace Tests\Feature;

use App\ApplicationStatus;
use App\Models\Application;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OfferStatus;
use App\OrganizationRole;
use App\Services\CloudinaryService;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;
use Tests\TestCase;

class ApplicationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_can_apply_with_a_saved_cv(): void
    {
        Storage::fake('local');
        $candidate = $this->candidateWithSavedLocalCv();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $this->mockCloudinaryUpload();
        Sanctum::actingAs($candidate);

        $response = $this->post('/api/applications/'.$offer->id, [
            'cover_letter' => 'I would love to join your team.',
            'video' => UploadedFile::fake()->create('intro.webm', 128, 'video/webm'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()->assertJsonPath('data.status', 'PENDING');

        $application = Application::where('offer_id', $offer->id)
            ->where('user_id', $candidate->id)
            ->firstOrFail();

        $this->assertNotNull($application->cv_path);
        $this->assertNotSame($candidate->default_cv_path, $application->cv_path);
        $this->assertSame('jobbridge/application-videos/user-1-intro.webm', $application->video_path);
        Storage::disk('local')->assertExists($application->cv_path);
    }

    public function test_candidate_cannot_apply_twice_to_the_same_offer(): void
    {
        Storage::fake('local');
        $candidate = $this->candidateWithSavedLocalCv();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Application::factory()->create([
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
        ]);
        $this->mockCloudinaryUpload();
        Sanctum::actingAs($candidate);

        $this->post('/api/applications/'.$offer->id, [
            'video' => UploadedFile::fake()->create('intro.webm', 128, 'video/webm'),
        ], ['Accept' => 'application/json'])->assertStatus(409);

        $this->assertSame(1, Application::where('offer_id', $offer->id)->count());
    }

    public function test_recruiter_can_update_application_status_for_their_offer(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create(['organization_id' => $organization->id]);
        $application = Application::factory()->create(['offer_id' => $offer->id]);
        Sanctum::actingAs($recruiter);

        $this->putJson('/api/applications/'.$application->id, ['status' => 'SHORTLISTED'])
            ->assertOk()
            ->assertJsonPath('data.status', 'SHORTLISTED');

        $this->assertDatabaseHas('applications', [
            'id' => $application->id,
            'status' => 'SHORTLISTED',
        ]);
    }

    public function test_candidate_cannot_update_their_application_status(): void
    {
        $candidate = User::factory()->candidate()->create();
        $application = Application::factory()->create(['user_id' => $candidate->id]);
        Sanctum::actingAs($candidate);

        $this->putJson('/api/applications/'.$application->id, ['status' => 'ACCEPTED'])
            ->assertForbidden();

        $this->assertDatabaseHas('applications', [
            'id' => $application->id,
            'status' => ApplicationStatus::Pending->value,
        ]);
    }

    public function test_candidate_only_sees_their_own_applications(): void
    {
        $candidate = User::factory()->candidate()->create();
        $otherCandidate = User::factory()->candidate()->create();
        $ownApplication = Application::factory()->create(['user_id' => $candidate->id]);
        Application::factory()->create(['user_id' => $otherCandidate->id]);
        Sanctum::actingAs($candidate);

        $ids = collect($this->getJson('/api/applications')->json('data'))->pluck('id');

        $this->assertSame([$ownApplication->id], $ids->all());
    }

    public function test_application_index_hides_applications_to_legacy_training_offers(): void
    {
        $candidate = User::factory()->candidate()->create();
        $jobApplication = Application::factory()->create(['user_id' => $candidate->id]);
        $trainingOffer = Offer::factory()->training()->create();
        $trainingApplication = Application::factory()->create([
            'user_id' => $candidate->id,
            'offer_id' => $trainingOffer->id,
        ]);
        Sanctum::actingAs($candidate);

        $ids = collect($this->getJson('/api/applications')->assertOk()->json('data'))->pluck('id');

        $this->assertSame([$jobApplication->id], $ids->all());
        $this->assertDatabaseHas('applications', ['id' => $trainingApplication->id]);
    }

    public function test_candidate_can_withdraw_their_application(): void
    {
        $candidate = User::factory()->candidate()->create();
        $application = Application::factory()->create(['user_id' => $candidate->id]);
        Sanctum::actingAs($candidate);

        $this->deleteJson('/api/applications/'.$application->id)->assertNoContent();

        $this->assertDatabaseMissing('applications', ['id' => $application->id]);
    }

    public function test_guest_cannot_apply(): void
    {
        $offer = Offer::factory()->create();

        $this->postJson('/api/applications/'.$offer->id, [])->assertUnauthorized();
    }

    public function test_withdrawing_application_deletes_uploaded_cv_and_owner_can_download(): void
    {
        Storage::fake('local');
        $candidate = $this->candidateWithSavedLocalCv();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $this->mockCloudinaryUpload(withDeletes: true);
        Sanctum::actingAs($candidate);

        $created = $this->post('/api/applications/'.$offer->id, [
            'video' => UploadedFile::fake()->create('intro.webm', 128, 'video/webm'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $applicationId = $created->json('data.id');
        $application = Application::findOrFail($applicationId);
        $cvPath = $application->cv_path;

        $this->get('/api/applications/'.$applicationId.'/cv')->assertOk();

        $this->deleteJson('/api/applications/'.$applicationId)->assertNoContent();
        Storage::disk('local')->assertMissing($cvPath);
    }

    public function test_candidate_can_apply_using_saved_profile_cv(): void
    {
        $candidate = User::factory()->candidate()->create([
            'default_cv_path' => 'jobbridge/profile-cvs/user-1-cv.pdf',
            'default_cv_version' => 123,
            'default_cv_filename' => 'my-cv.pdf',
        ]);
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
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
        Sanctum::actingAs($candidate);

        $this->post('/api/applications/'.$offer->id, [
            'video' => UploadedFile::fake()->create('intro.webm', 128, 'video/webm'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $application = Application::where('offer_id', $offer->id)->where('user_id', $candidate->id)->firstOrFail();
        $this->assertSame('jobbridge/application-cvs/user-1-copy.pdf', $application->cv_path);
        $this->assertSame('my-cv.pdf', $application->cv_filename);
    }

    private function candidateWithSavedLocalCv(): User
    {
        $candidate = User::factory()->candidate()->create([
            'default_cv_path' => 'cvs/saved-cv.pdf',
            'default_cv_filename' => 'saved-cv.pdf',
        ]);
        Storage::disk('local')->put('cvs/saved-cv.pdf', 'saved cv contents');

        return $candidate;
    }

    private function mockCloudinaryUpload(bool $withDeletes = false): void
    {
        $this->mock(CloudinaryService::class, function (MockInterface $mock) use ($withDeletes): void {
            $mock->shouldReceive('cvUrl')->andReturn(null);
            $mock->shouldReceive('uploadVideo')->andReturn([
                'public_id' => 'jobbridge/application-videos/user-1-intro.webm',
                'version' => 789,
                'secure_url' => 'https://res.cloudinary.com/demo/video/upload/v789/jobbridge/application-videos/user-1-intro.webm',
                'resource_type' => 'video',
            ]);

            if ($withDeletes) {
                $mock->shouldReceive('deleteVideo')->once();
                $mock->shouldReceive('deleteCv')->once();
            }
        });
    }
}
