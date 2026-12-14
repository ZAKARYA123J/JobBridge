<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use App\UserRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_registration_returns_token_and_creates_user(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'New Candidate',
            'email' => 'candidate@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'CANDIDATE',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.email', 'candidate@example.com')
            ->assertJsonPath('data.role', 'CANDIDATE')
            ->assertJsonStructure(['data', 'token']);

        $this->assertDatabaseHas('users', [
            'email' => 'candidate@example.com',
            'role' => 'CANDIDATE',
        ]);
        $this->assertNotEmpty($response->json('token'));
    }

    public function test_recruiter_registration_creates_owned_organization(): void
    {
        $this->postJson('/api/register', [
            'name' => 'New Recruiter',
            'email' => 'recruiter@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'RECRUITER',
            'organization_name' => 'Acme Maroc',
        ])->assertCreated()->assertJsonPath('data.role', 'RECRUITER');

        $organization = Organization::where('name', 'Acme Maroc')->firstOrFail();
        $recruiter = User::where('email', 'recruiter@example.com')->firstOrFail();

        $this->assertTrue($organization->users()->whereKey($recruiter->id)->exists());
        $this->assertSame('OWNER', $organization->users()->whereKey($recruiter->id)->first()->pivot->role);
    }

    public function test_admin_role_cannot_be_self_assigned_at_registration(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Sneaky User',
            'email' => 'sneaky@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'ADMIN',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertDatabaseMissing('users', ['email' => 'sneaky@example.com']);
    }

    public function test_login_returns_token_for_valid_credentials(): void
    {
        $user = User::factory()->candidate()->create([
            'email' => 'login@example.com',
            'password' => 'secret-password',
        ]);

        $this->postJson('/api/login', [
            'email' => 'login@example.com',
            'password' => 'secret-password',
        ])->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonStructure(['data', 'token']);
    }

    public function test_login_returns_422_for_invalid_password(): void
    {
        User::factory()->create([
            'email' => 'login@example.com',
            'password' => 'secret-password',
        ]);

        $this->postJson('/api/login', [
            'email' => 'login@example.com',
            'password' => 'wrong-password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_authenticated_user_can_fetch_profile(): void
    {
        $user = User::factory()->recruiter()->create();

        Sanctum::actingAs($user);

        $this->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.role', UserRole::Recruiter->value);
    }

    public function test_logout_revokes_current_access_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/logout')
            ->assertNoContent();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_guest_cannot_access_dashboard(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
    }

    public function test_api_password_reset_and_email_verification_flow(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'verify@example.com']);

        Sanctum::actingAs($user);

        $this->postJson('/api/email/verification-notification')
            ->assertOk()
            ->assertJsonPath('status', 'verification-link-sent');

        $signedUrl = \Illuminate\Support\Facades\URL::temporarySignedRoute(
            'api.verification.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1($user->email)]
        );

        $this->getJson($signedUrl)
            ->assertOk()
            ->assertJsonPath('status', 'verified');

        $this->assertTrue($user->fresh()->hasVerifiedEmail());

        $this->postJson('/api/forgot-password', ['email' => 'verify@example.com'])
            ->assertOk();
    }
}
