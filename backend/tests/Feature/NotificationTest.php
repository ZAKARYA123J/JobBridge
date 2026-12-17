<?php

namespace Tests\Feature;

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
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_recruiter_is_notified_when_a_candidate_applies(): void
    {
        Storage::fake('local');

        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create([
            'organization_id' => $organization->id,
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $candidate = User::factory()->candidate()->create([
            'default_cv_path' => 'cvs/saved-cv.pdf',
            'default_cv_filename' => 'saved-cv.pdf',
        ]);
        Storage::disk('local')->put('cvs/saved-cv.pdf', 'saved cv contents');
        $this->mock(CloudinaryService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('cvUrl')->andReturn(null);
            $mock->shouldReceive('uploadVideo')->andReturn([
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

        $this->assertDatabaseCount('notifications', 1);
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $recruiter->id,
            'notifiable_type' => User::class,
            'read_at' => null,
        ]);

        Sanctum::actingAs($recruiter);

        $this->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('data.count', 1);

        $this->postJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('data.marked', 1);

        $this->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('data.count', 0);
    }

    public function test_candidate_is_notified_when_their_application_status_changes(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create(['organization_id' => $organization->id]);
        $candidate = User::factory()->candidate()->create();
        $application = Application::factory()->create([
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
        ]);

        Sanctum::actingAs($recruiter);

        $this->putJson('/api/applications/'.$application->id, ['status' => 'SHORTLISTED'])
            ->assertOk();

        $this->assertDatabaseCount('notifications', 1);
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $candidate->id,
            'notifiable_type' => User::class,
        ]);

        Sanctum::actingAs($candidate);

        $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Application update')
            ->assertJsonPath('data.0.is_read', false);
    }

    public function test_users_cannot_mark_another_users_notification_as_read(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $notification = $owner->notifications()->create([
            'id' => (string) Str::uuid(),
            'type' => 'jobbridge.application',
            'data' => [
                'title' => 'Hello',
                'body' => 'World',
            ],
        ]);

        Sanctum::actingAs($other);

        $this->postJson('/api/notifications/'.$notification->id.'/read')->assertNotFound();
    }
}
