<?php

namespace Tests\Feature;

use App\InterviewStatus;
use App\Models\Application;
use App\Models\Interview;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OrganizationRole;
use App\Services\VideoRequestSigner;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class VideoInterviewTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_and_recruiter_can_request_short_lived_video_tokens(): void
    {
        [$privatePem, $publicPem] = $this->configureVideoSigning();
        [$interview, $candidate, $recruiter] = $this->createInterviewFixture();

        Sanctum::actingAs($candidate);
        $candidateResponse = $this->postJson('/api/interviews/'.$interview->id.'/video-token')
            ->assertOk()
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.interview_id', $interview->id)
            ->assertJsonPath('data.room_id', 'interview-'.$interview->id)
            ->assertJsonPath('data.role', 'candidate')
            ->assertJsonPath('data.participant.role', 'candidate')
            ->assertJsonPath('data.participant.name', $candidate->name)
            ->assertJsonPath('data.websocket_url', 'ws://localhost:8080/ws');

        $this->assertSame(300, $candidateResponse->json('data.expires_in'));
        $this->assertDatabaseHas('interviews', [
            'id' => $interview->id,
            'video_room_id' => 'interview-'.$interview->id,
        ]);

        $candidateClaims = $this->decodeAndVerifyJwt($candidateResponse->json('data.token'), $publicPem);
        $this->assertSame('RS256', $candidateClaims['header']['alg']);
        $this->assertSame('jobbridge-video', $candidateClaims['payload']['iss']);
        $this->assertSame('jobbridge-video', $candidateClaims['payload']['aud']);
        $this->assertSame((string) $candidate->id, $candidateClaims['payload']['sub']);
        $this->assertSame($candidate->id, $candidateClaims['payload']['user_id']);
        $this->assertSame($interview->id, $candidateClaims['payload']['interview_id']);
        $this->assertSame('interview-'.$interview->id, $candidateClaims['payload']['room_id']);
        $this->assertSame('candidate', $candidateClaims['payload']['role']);
        $this->assertSame($candidate->name, $candidateClaims['payload']['name']);
        $this->assertNotEmpty($candidateClaims['payload']['jti']);
        $this->assertSame($candidateClaims['payload']['iat'] + 300, $candidateClaims['payload']['exp']);

        Sanctum::actingAs($recruiter);
        $recruiterResponse = $this->postJson('/api/interviews/'.$interview->id.'/video-token')
            ->assertOk()
            ->assertJsonPath('data.role', 'recruiter')
            ->assertJsonPath('data.participant.role', 'recruiter');

        $recruiterClaims = $this->decodeAndVerifyJwt($recruiterResponse->json('data.token'), $publicPem);
        $this->assertSame((string) $recruiter->id, $recruiterClaims['payload']['sub']);
        $this->assertSame('recruiter', $recruiterClaims['payload']['role']);
        $this->assertNotSame($candidateClaims['payload']['jti'], $recruiterClaims['payload']['jti']);
    }

    public function test_unrelated_users_and_ended_interviews_cannot_get_video_tokens(): void
    {
        $this->configureVideoSigning();
        [$interview] = $this->createInterviewFixture();

        Sanctum::actingAs(User::factory()->candidate()->create());
        $this->postJson('/api/interviews/'.$interview->id.'/video-token')->assertForbidden();

        $otherOrganization = Organization::factory()->create();
        $otherRecruiter = User::factory()->recruiter()->create();
        $otherOrganization->users()->attach($otherRecruiter, ['role' => OrganizationRole::Owner->value]);
        Sanctum::actingAs($otherRecruiter);
        $this->postJson('/api/interviews/'.$interview->id.'/video-token')->assertForbidden();

        $interview->update(['status' => InterviewStatus::Cancelled]);
        Sanctum::actingAs($interview->application->user);
        $this->postJson('/api/interviews/'.$interview->id.'/video-token')->assertForbidden();

        $interview->update(['status' => InterviewStatus::Completed]);
        $this->postJson('/api/interviews/'.$interview->id.'/video-token')->assertForbidden();

        $interview->update(['status' => InterviewStatus::Scheduled, 'video_ended_at' => now()]);
        $this->postJson('/api/interviews/'.$interview->id.'/video-token')->assertForbidden();

        $phoneInterview = $interview->application->interviews()->create([
            'scheduled_at' => now()->addDay(),
            'duration_minutes' => 30,
            'type' => 'PHONE',
            'location' => 'Phone call',
            'status' => InterviewStatus::Scheduled,
            'created_by' => $otherRecruiter->id,
        ]);
        $this->postJson('/api/interviews/'.$phoneInterview->id.'/video-token')->assertUnprocessable();
    }

    public function test_video_webhook_requires_valid_signature_and_updates_interview_state(): void
    {
        $this->configureVideoSigning();
        config(['services.video.internal_secret' => 'webhook-secret']);
        [$interview] = $this->createInterviewFixture();

        $startedBody = json_encode([
            'event_id' => 'evt-started-1',
            'type' => 'interview.started',
            'occurred_at' => now()->toISOString(),
            'interview_id' => $interview->id,
            'room_id' => 'interview-'.$interview->id,
            'participant' => ['user_id' => $interview->application->user_id, 'role' => 'candidate', 'name' => 'Candidate'],
            'data' => [],
        ], JSON_UNESCAPED_SLASHES);

        $this->signedWebhookRequest($startedBody, time(), 'sha256=invalid')->assertUnauthorized();
        $this->signedWebhookRequest($startedBody, time() - 3600, null)->assertUnauthorized();
        $this->assertNull($interview->fresh()->video_started_at);

        $this->signedWebhookRequest($startedBody, time(), null)
            ->assertOk()
            ->assertJsonPath('data.type', 'interview.started')
            ->assertJsonPath('data.status', 'processed');
        $this->assertNotNull($interview->fresh()->video_started_at);
        $this->assertFalse($interview->fresh()->video_started_at->isFuture());

        $endedBody = json_encode([
            'event_id' => 'evt-ended-1',
            'type' => 'interview.ended',
            'occurred_at' => now()->toISOString(),
            'interview_id' => $interview->id,
            'room_id' => 'interview-'.$interview->id,
            'data' => ['reason' => 'ended'],
        ], JSON_UNESCAPED_SLASHES);

        $this->signedWebhookRequest($endedBody, time(), null)->assertOk();
        $interview->refresh();
        $this->assertNotNull($interview->video_ended_at);
        $this->assertSame(InterviewStatus::Completed, $interview->status);

        $missingBody = json_encode([
            'event_id' => 'evt-missing',
            'type' => 'interview.started',
            'occurred_at' => now()->toISOString(),
            'interview_id' => 999999,
        ], JSON_UNESCAPED_SLASHES);
        $this->signedWebhookRequest($missingBody, time(), null)->assertNotFound();

        $joinedBody = json_encode([
            'event_id' => 'evt-joined',
            'type' => 'participant.joined',
            'occurred_at' => now()->toISOString(),
            'interview_id' => $interview->id,
            'room_id' => 'interview-'.$interview->id,
            'participant' => ['user_id' => $interview->application->user_id, 'role' => 'candidate', 'name' => 'Candidate'],
        ], JSON_UNESCAPED_SLASHES);
        $this->signedWebhookRequest($joinedBody, time(), null)->assertOk();
    }

    public function test_cancelling_interview_closes_video_room_with_signed_internal_request(): void
    {
        $this->configureVideoSigning();
        config([
            'services.video.internal_url' => 'https://video.example.test',
            'services.video.internal_secret' => 'shared-secret',
        ]);
        [$interview, $candidate, $recruiter] = $this->createInterviewFixture();
        Http::fake([
            'https://video.example.test/internal/v1/interviews/*/close' => Http::response(['data' => ['closed_rooms' => 1]], 200),
        ]);

        Sanctum::actingAs($recruiter);
        $this->postJson('/api/interviews/'.$interview->id.'/cancel')
            ->assertOk()
            ->assertJsonPath('data.status', 'CANCELLED');

        $expectedPath = '/internal/v1/interviews/'.$interview->id.'/close';
        Http::assertSent(function (ClientRequest $request) use ($expectedPath): bool {
            if ($request->method() !== 'POST' || ! str_ends_with($request->url(), $expectedPath)) {
                return false;
            }
            $timestamp = (int) $request->header('X-JobBridge-Timestamp')[0];
            $signature = $request->header('X-JobBridge-Signature')[0] ?? '';
            $expected = app(VideoRequestSigner::class)->sign(
                'shared-secret',
                $timestamp,
                'POST',
                $expectedPath,
                $request->body(),
            );

            return $signature === $expected && str_contains($request->body(), 'cancelled');
        });
        Http::assertSentCount(1);
    }

    public function test_recruiter_can_schedule_online_interview_without_meeting_link(): void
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
        $this->postJson('/api/applications/'.$application->id.'/interviews', [
            'scheduled_at' => now()->addDay()->toISOString(),
            'duration_minutes' => 45,
            'type' => 'ONLINE',
            'meeting_link' => null,
        ])->assertCreated()
            ->assertJsonPath('data.type', 'ONLINE')
            ->assertJsonPath('data.meeting_link', null);
    }

    public function test_interview_show_is_authorized_and_exposes_video_call_path(): void
    {
        $this->configureVideoSigning();
        [$interview, $candidate, $recruiter] = $this->createInterviewFixture();

        Sanctum::actingAs($candidate);
        $this->getJson('/api/interviews/'.$interview->id)
            ->assertOk()
            ->assertJsonPath('data.id', $interview->id)
            ->assertJsonPath('data.video_room_id', 'interview-'.$interview->id)
            ->assertJsonPath('data.video_call_path', '/interviews/'.$interview->id.'/call');

        Sanctum::actingAs($recruiter);
        $this->getJson('/api/interviews/'.$interview->id)->assertOk();

        Sanctum::actingAs(User::factory()->candidate()->create());
        $this->getJson('/api/interviews/'.$interview->id)->assertForbidden();
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function configureVideoSigning(): array
    {
        $resource = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $this->assertNotFalse($resource);
        $this->assertTrue(openssl_pkey_export($resource, $privatePem));
        $details = openssl_pkey_get_details($resource);
        $this->assertIsArray($details);
        $publicPem = $details['key'];

        $path = tempnam(sys_get_temp_dir(), 'jobbridge-video-jwt-');
        file_put_contents($path, $privatePem);
        chmod($path, 0600);
        $this->beforeApplicationDestroyed(function () use ($path): void {
            if (is_file($path)) {
                unlink($path);
            }
        });

        config([
            'services.video.jwt_private_key_path' => $path,
            'services.video.jwt_issuer' => 'jobbridge-video',
            'services.video.jwt_audience' => 'jobbridge-video',
            'services.video.token_ttl' => 300,
            'services.video.websocket_url' => 'ws://localhost:8080/ws',
            'services.video.internal_url' => '',
            'services.video.internal_secret' => '',
        ]);

        return [$privatePem, $publicPem];
    }

    /**
     * @return array{0: Interview, 1: User, 2: User}
     */
    private function createInterviewFixture(): array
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
        $interview = $application->interviews()->create([
            'scheduled_at' => now()->addHour(),
            'duration_minutes' => 45,
            'type' => 'ONLINE',
            'meeting_link' => 'https://meet.example.com/abc',
            'status' => InterviewStatus::Scheduled,
            'created_by' => $recruiter->id,
        ]);

        return [$interview, $candidate, $recruiter];
    }

    /**
     * @return array{header: array<string, mixed>, payload: array<string, mixed>, signature: string, signing_input: string}
     */
    private function decodeAndVerifyJwt(string $token, string $publicPem): array
    {
        $segments = explode('.', $token);
        $this->assertCount(3, $segments);
        $signature = $this->base64UrlDecode($segments[2]);
        $signingInput = $segments[0].'.'.$segments[1];
        $publicKey = openssl_pkey_get_public($publicPem);
        $this->assertNotFalse($publicKey);
        $this->assertSame(1, openssl_verify($signingInput, $signature, $publicKey, OPENSSL_ALGO_SHA256));

        return [
            'header' => json_decode($this->base64UrlDecode($segments[0]), true),
            'payload' => json_decode($this->base64UrlDecode($segments[1]), true),
            'signature' => $signature,
            'signing_input' => $signingInput,
        ];
    }

    private function base64UrlDecode(string $value): string
    {
        $padded = str_pad(strtr($value, '-_', '+/'), (int) (ceil(strlen($value) / 4) * 4), '=', STR_PAD_RIGHT);

        return (string) base64_decode($padded, true);
    }

    private function signedWebhookRequest(string $body, int $timestamp, ?string $signatureOverride): TestResponse
    {
        $secret = (string) config('services.video.internal_secret');
        $signature = $signatureOverride ?? app(VideoRequestSigner::class)->sign(
            $secret,
            $timestamp,
            'POST',
            '/api/internal/video-events',
            $body,
        );

        return $this->call(
            'POST',
            '/api/internal/video-events',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_X_JOBBRIDGE_TIMESTAMP' => (string) $timestamp,
                'HTTP_X_JOBBRIDGE_SIGNATURE' => $signature,
            ],
            $body,
        );
    }
}
