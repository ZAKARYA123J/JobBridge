<?php

namespace Tests\Feature;

use App\ApplicationStatus;
use App\Models\Application;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OfferStatus;
use App\OrganizationRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ApplicationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_can_apply_with_a_cv(): void
    {
        Storage::fake('local');
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Sanctum::actingAs($candidate);

        $response = $this->post('/api/applications/'.$offer->id, [
            'cover_letter' => 'I would love to join your team.',
            'cv' => UploadedFile::fake()->create('cv.pdf', 100, 'application/pdf'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()->assertJsonPath('data.status', 'PENDING');

        $application = Application::where('offer_id', $offer->id)
            ->where('user_id', $candidate->id)
            ->firstOrFail();

        $this->assertNotNull($application->cv_path);
        Storage::disk('local')->assertExists($application->cv_path);
    }

    public function test_candidate_cannot_apply_twice_to_the_same_offer(): void
    {
        Storage::fake('local');
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Application::factory()->create([
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
        ]);
        Sanctum::actingAs($candidate);

        $this->post('/api/applications/'.$offer->id, [
            'cv' => UploadedFile::fake()->create('cv.pdf', 100, 'application/pdf'),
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
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Sanctum::actingAs($candidate);

        $created = $this->post('/api/applications/'.$offer->id, [
            'cv' => UploadedFile::fake()->create('cv.pdf', 100, 'application/pdf'),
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
        Storage::fake('local');
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Sanctum::actingAs($candidate);

        $this->post('/api/profile/cv', [
            'cv' => UploadedFile::fake()->create('my-cv.pdf', 120, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.has_default_cv', true);

        $this->postJson('/api/applications/'.$offer->id, [
            'use_profile_cv' => true,
            'cover_letter' => 'Applying with my saved profile CV.',
        ])->assertCreated();

        $application = Application::where('offer_id', $offer->id)->where('user_id', $candidate->id)->firstOrFail();
        Storage::disk('local')->assertExists($application->cv_path);
    }
}
