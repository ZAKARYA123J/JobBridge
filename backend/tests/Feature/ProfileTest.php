<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_authenticated_user_can_view_profile(): void
    {
        $user = User::factory()->candidate()->create([
            'phone' => '+212600000000',
            'headline' => 'Frontend developer',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.headline', 'Frontend developer')
            ->assertJsonPath('data.phone', '+212600000000');
    }

    public function test_user_can_update_their_profile(): void
    {
        $user = User::factory()->candidate()->create();

        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'name' => 'Updated Name',
            'phone' => '+212611111111',
            'headline' => 'Laravel developer',
            'location' => 'Casablanca',
            'website' => 'https://example.com',
            'bio' => 'I build web applications.',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Updated Name')
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.headline', 'Laravel developer');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Updated Name',
            'email' => $user->email,
            'location' => 'Casablanca',
        ]);
    }

    public function test_user_cannot_change_their_email(): void
    {
        $user = User::factory()->candidate()->create(['email' => 'original@example.com']);

        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'name' => $user->name,
            'email' => 'updated@example.com',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'email' => 'original@example.com',
        ]);
    }

    public function test_user_can_submit_their_current_email_unchanged(): void
    {
        $user = User::factory()->candidate()->create(['email' => 'original@example.com']);

        Sanctum::actingAs($user);

        $this->putJson('/api/profile', [
            'name' => $user->name,
            'email' => 'original@example.com',
        ])->assertOk()
            ->assertJsonPath('data.email', 'original@example.com');
    }

    public function test_user_can_change_their_password(): void
    {
        $user = User::factory()->create(['password' => 'password']);

        Sanctum::actingAs($user);

        $this->putJson('/api/profile/password', [
            'current_password' => 'password',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertNoContent();

        $this->assertTrue(Hash::check('new-password-123', $user->fresh()->password));
    }

    public function test_password_change_requires_the_current_password(): void
    {
        $user = User::factory()->create(['password' => 'password']);

        Sanctum::actingAs($user);

        $this->putJson('/api/profile/password', [
            'current_password' => 'wrong-password',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');
    }

    public function test_user_can_delete_their_account_with_their_password(): void
    {
        $user = User::factory()->create(['password' => 'password']);
        $token = $user->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->deleteJson('/api/profile', ['current_password' => 'password'])
            ->assertNoContent();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_deleting_account_requires_the_correct_password(): void
    {
        $user = User::factory()->create(['password' => 'password']);

        Sanctum::actingAs($user);

        $this->deleteJson('/api/profile', ['current_password' => 'wrong-password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('current_password');

        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }

    public function test_only_admin_cannot_delete_their_account(): void
    {
        $admin = User::factory()->admin()->create(['password' => 'password']);

        Sanctum::actingAs($admin);

        $this->deleteJson('/api/profile', ['current_password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('current_password');

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_guest_cannot_view_profile(): void
    {
        $this->getJson('/api/profile')->assertUnauthorized();
    }
}
