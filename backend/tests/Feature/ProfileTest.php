<?php

namespace Tests\Feature;

use App\Models\User;
use App\UserRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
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

    #[DataProvider('userRoles')]
    public function test_user_of_every_role_can_upload_profile_photo(UserRole $role): void
    {
        Storage::fake('public');

        $user = match ($role) {
            UserRole::Candidate => User::factory()->candidate()->create(),
            UserRole::Recruiter => User::factory()->recruiter()->create(),
            UserRole::Admin => User::factory()->admin()->create(),
        };

        Sanctum::actingAs($user);

        $response = $this->post('/api/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('photo.png', 120, 120),
        ]);

        $path = $user->fresh()->avatar_path;
        $this->assertNotNull($path);

        $response->assertOk()
            ->assertJsonPath('data.avatar_url', Storage::disk('public')->url($path));
        Storage::disk('public')->assertExists($path);
    }

    public function test_user_can_remove_their_profile_photo(): void
    {
        Storage::fake('public');
        $user = User::factory()->candidate()->create();

        Sanctum::actingAs($user);

        $this->post('/api/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('photo.jpg', 120, 120),
        ])->assertOk();

        $path = $user->fresh()->avatar_path;
        $this->assertNotNull($path);

        $this->deleteJson('/api/profile/avatar')
            ->assertOk()
            ->assertJsonPath('data.avatar_url', null);

        $this->assertNull($user->fresh()->avatar_path);
        Storage::disk('public')->assertMissing($path);
    }

    public function test_profile_photo_upload_rejects_a_non_image_file(): void
    {
        Storage::fake('public');
        $user = User::factory()->candidate()->create();

        Sanctum::actingAs($user);

        $this->post('/api/profile/avatar', [
            'avatar' => UploadedFile::fake()->create('notes.txt', 10, 'text/plain'),
        ])->assertUnprocessable()->assertJsonValidationErrors('avatar');

        $this->assertNull($user->fresh()->avatar_path);
    }

    public function test_guest_cannot_upload_profile_photo(): void
    {
        Storage::fake('public');

        $this->post('/api/profile/avatar', [
            'avatar' => UploadedFile::fake()->image('photo.png', 120, 120),
        ])->assertUnauthorized();
    }

    /**
     * @return array<string, array<UserRole>>
     */
    public static function userRoles(): array
    {
        return [
            'candidate' => [UserRole::Candidate],
            'recruiter' => [UserRole::Recruiter],
            'admin' => [UserRole::Admin],
        ];
    }
}
