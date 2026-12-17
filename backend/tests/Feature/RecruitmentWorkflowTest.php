<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\City;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OfferStatus;
use App\OfferType;
use App\OrganizationRole;
use App\Services\CloudinaryService;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Mockery\MockInterface;
use Tests\TestCase;

class RecruitmentWorkflowTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_recruiter_can_manage_application_history_notes_rating_compare_export_and_video(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create(['organization_id' => $organization->id]);
        $candidate = User::factory()->candidate()->create([
            'institution' => 'ENSA',
            'degree' => 'Ingénieur',
            'technical_skills' => ['Laravel'],
        ]);
        $application = Application::factory()->create([
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
            'video_path' => 'jobbridge/application-videos/user-1-intro.webm',
            'video_version' => 789,
        ]);

        $this->mock(CloudinaryService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('videoUrl')->andReturn('https://res.cloudinary.com/demo/video.webm');
        });
        Http::fake(['*' => Http::response('video-bytes', 200, ['Content-Type' => 'video/webm'])]);

        Sanctum::actingAs($recruiter);

        $this->putJson('/api/applications/'.$application->id, [
            'status' => 'SHORTLISTED',
            'note' => 'Strong academic background',
        ])->assertOk()->assertJsonPath('data.status', 'SHORTLISTED');

        $this->assertDatabaseHas('application_status_histories', [
            'application_id' => $application->id,
            'to_status' => 'SHORTLISTED',
            'note' => 'Strong academic background',
        ]);

        $this->putJson('/api/applications/'.$application->id, ['rating' => 5])
            ->assertOk()
            ->assertJsonPath('data.rating', 5);

        $this->postJson('/api/applications/'.$application->id.'/notes', [
            'note' => 'Great communication skills.',
        ])->assertCreated();

        $this->getJson('/api/applications?'.http_build_query(['skill' => 'Laravel', 'min_rating' => 5]))
            ->assertOk()
            ->assertJsonFragment(['id' => $application->id]);

        $this->getJson('/api/applications/compare?'.http_build_query(['ids' => [$application->id]]))
            ->assertOk()
            ->assertJsonPath('data.0.id', $application->id);

        $this->get('/api/applications/export')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');

        $this->get('/api/applications/'.$application->id.'/video')
            ->assertOk()
            ->assertHeader('content-type', 'video/webm');

        Sanctum::actingAs(User::factory()->candidate()->create());
        $this->getJson('/api/applications/'.$application->id.'/video')->assertForbidden();

        Sanctum::actingAs($candidate);
        $this->get('/api/applications/'.$application->id.'/video')->assertOk();
    }

    public function test_cloudinary_video_url_keeps_extension_when_public_id_includes_it(): void
    {
        config([
            'services.cloudinary.url' => 'cloudinary://key:secret@demo',
            'services.cloudinary.folder' => 'jobbridge',
        ]);

        $url = (new CloudinaryService)->videoUrl(
            'jobbridge/application-videos/user-1-intro.webm',
            789,
        );

        $this->assertSame(
            '/demo/video/upload/v789/jobbridge/application-videos/user-1-intro.webm.webm',
            parse_url($url, PHP_URL_PATH),
        );
    }

    public function test_recruiter_can_schedule_interview_and_candidate_can_respond(): void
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
        $scheduledAt = now()->addDays(3)->setSeconds(0);
        $created = $this->postJson('/api/applications/'.$application->id.'/interviews', [
            'scheduled_at' => $scheduledAt->toISOString(),
            'duration_minutes' => 45,
            'type' => 'ONLINE',
            'meeting_link' => 'https://meet.example.com/abc',
            'instructions' => 'Bring your portfolio.',
        ])->assertCreated();

        $interviewId = $created->json('data.id');
        $this->assertDatabaseHas('applications', [
            'id' => $application->id,
            'status' => 'INTERVIEW_SCHEDULED',
        ]);
        $this->assertDatabaseHas('application_status_histories', [
            'application_id' => $application->id,
            'to_status' => 'INTERVIEW_SCHEDULED',
        ]);
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $candidate->id,
        ]);

        Sanctum::actingAs($candidate);
        $this->getJson('/api/interviews')->assertOk()->assertJsonFragment(['id' => $interviewId]);

        $this->postJson('/api/interviews/'.$interviewId.'/respond', [
            'status' => 'ACCEPTED',
            'message' => 'See you there.',
        ])->assertOk()->assertJsonPath('data.status', 'ACCEPTED');

        $this->assertDatabaseHas('interviews', [
            'id' => $interviewId,
            'status' => 'ACCEPTED',
        ]);
    }

    public function test_company_follow_and_saved_search_alerts_fire_when_offer_is_published(): void
    {
        $organization = Organization::factory()->create([
            'industry' => 'Technology',
            'company_size' => 'MEDIUM',
            'founded_year' => 2015,
            'region' => 'Casablanca-Settat',
        ]);
        $city = City::factory()->create();
        $candidate = User::factory()->candidate()->create();

        Sanctum::actingAs($candidate);
        $this->postJson('/api/organizations/'.$organization->id.'/follow')
            ->assertOk()
            ->assertJsonPath('data.is_following', true);

        $this->postJson('/api/saved-searches', [
            'name' => 'PFE Casablanca',
            'filters' => [
                'type' => 'INTERNSHIP',
                'internship_category' => 'PFE',
                'city_id' => $city->id,
            ],
        ])->assertCreated();

        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        Sanctum::actingAs($recruiter);

        $this->postJson('/api/offers', [
            'organization_id' => $organization->id,
            'type' => 'INTERNSHIP',
            'title' => 'PFE Data Engineer',
            'description' => 'Join our data team.',
            'internship_category' => 'PFE',
            'education_level' => 'BAC5',
            'city_id' => $city->id,
            'status' => 'PUBLISHED',
            'is_paid' => true,
        ])->assertCreated();

        $this->assertGreaterThanOrEqual(2, $candidate->notifications()->count());
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $candidate->id,
            'type' => 'jobbridge.company',
        ]);
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $candidate->id,
            'type' => 'jobbridge.saved_search',
        ]);

        Sanctum::actingAs($candidate);
        $this->getJson('/api/organizations/'.$organization->id)
            ->assertOk()
            ->assertJsonPath('data.industry', 'Technology')
            ->assertJsonPath('data.is_following', true)
            ->assertJsonCount(1, 'data.offers')
            ->assertJsonPath('data.offers.0.type', OfferType::Internship->value);
    }

    public function test_reminder_command_notifies_interview_candidates_and_offer_deadlines(): void
    {
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'expires_at' => now()->addDays(2),
        ]);
        $application = Application::factory()->create([
            'offer_id' => $offer->id,
            'user_id' => $candidate->id,
        ]);
        $interview = $application->interviews()->create([
            'scheduled_at' => now()->addHours(12),
            'duration_minutes' => 45,
            'type' => 'ONLINE',
            'meeting_link' => 'https://meet.example.com/reminder',
            'status' => 'ACCEPTED',
        ]);

        $this->artisan('recruitment:send-reminders')->assertSuccessful();

        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $candidate->id,
            'type' => 'jobbridge.interview',
        ]);
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $candidate->id,
            'type' => 'jobbridge.deadline',
        ]);
        $this->assertNotNull($interview->fresh()->reminder_sent_at);
        $this->assertNotNull($offer->fresh()->deadline_reminder_sent_at);
    }
}
