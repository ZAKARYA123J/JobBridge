<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Organization;
use App\Models\User;
use App\UserRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_guest_cannot_access_the_admin_area(): void
    {
        $this->getJson('/api/admin/users')->assertUnauthorized();
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();
    }

    public function test_non_admin_users_cannot_access_the_admin_area(): void
    {
        Sanctum::actingAs(User::factory()->candidate()->create());

        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/admin/dashboard')->assertForbidden();
    }

    public function test_admin_can_list_and_filter_users(): void
    {
        $admin = User::factory()->admin()->create();
        $candidate = User::factory()->candidate()->create(['name' => 'Salma Idrissi']);
        $recruiter = User::factory()->recruiter()->create();
        $organization = Organization::factory()->create();
        $organization->users()->attach($recruiter);
        Application::factory()->create(['user_id' => $candidate->id]);
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/users')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonStructure([
                'data' => [
                    ['id', 'name', 'email', 'role', 'role_label', 'applications_count', 'organizations_count'],
                ],
                'meta',
                'links',
            ]);

        $this->getJson('/api/admin/users?role=CANDIDATE')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $candidate->id)
            ->assertJsonPath('data.0.applications_count', 1);

        $this->getJson('/api/admin/users?search=salma')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $candidate->id);

        $this->getJson('/api/admin/users?role=RECRUITER')
            ->assertOk()
            ->assertJsonPath('data.0.organizations_count', 1);
    }

    public function test_admin_user_responses_include_profile_photo_urls(): void
    {
        Storage::fake('public');
        $admin = User::factory()->admin()->create();
        $candidate = User::factory()->candidate()->create([
            'name' => 'Photo Candidate',
            'email' => 'photo.candidate@example.com',
            'avatar_path' => 'avatars/candidate.png',
        ]);
        $noPhoto = User::factory()->candidate()->create(['name' => 'No Photo']);
        Sanctum::actingAs($admin);

        $expectedUrl = Storage::disk('public')->url('avatars/candidate.png');

        $this->getJson('/api/admin/users?search=photo.candidate')
            ->assertOk()
            ->assertJsonPath('data.0.id', $candidate->id)
            ->assertJsonPath('data.0.avatar_url', $expectedUrl);

        $this->putJson('/api/admin/users/'.$candidate->id, [
            'name' => $candidate->name,
            'role' => $candidate->role->value,
        ])->assertOk()
            ->assertJsonPath('data.avatar_url', $expectedUrl);

        $this->putJson('/api/admin/users/'.$noPhoto->id, [
            'name' => $noPhoto->name,
            'role' => $noPhoto->role->value,
        ])->assertOk()
            ->assertJsonPath('data.avatar_url', null);

        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonFragment(['id' => $candidate->id, 'avatar_url' => $expectedUrl]);
    }

    public function test_admin_can_create_a_user(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/admin/users', [
            'name' => 'New Recruiter',
            'email' => 'new.recruiter@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'RECRUITER',
            'phone' => '+212600000000',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'new.recruiter@example.com')
            ->assertJsonPath('data.role', 'RECRUITER')
            ->assertJsonPath('data.phone', '+212600000000');

        $this->assertDatabaseHas('users', [
            'email' => 'new.recruiter@example.com',
            'role' => 'RECRUITER',
        ]);
    }

    public function test_admin_can_update_another_users_profile_and_role(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $candidate = User::factory()->candidate()->create();

        $this->putJson('/api/admin/users/'.$candidate->id, [
            'name' => 'Updated Candidate',
            'role' => 'RECRUITER',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Updated Candidate')
            ->assertJsonPath('data.email', $candidate->email)
            ->assertJsonPath('data.role', 'RECRUITER');

        $this->assertDatabaseHas('users', [
            'id' => $candidate->id,
            'name' => 'Updated Candidate',
            'email' => $candidate->email,
            'role' => 'RECRUITER',
        ]);
    }

    public function test_admin_cannot_change_an_existing_users_email(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $candidate = User::factory()->candidate()->create(['email' => 'original@example.com']);

        $this->putJson('/api/admin/users/'.$candidate->id, [
            'name' => $candidate->name,
            'email' => 'updated@example.com',
            'role' => 'CANDIDATE',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseHas('users', [
            'id' => $candidate->id,
            'email' => 'original@example.com',
        ]);
    }

    public function test_admin_cannot_create_a_second_admin(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/users', [
            'name' => 'Second Admin',
            'email' => 'second.admin@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'ADMIN',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertDatabaseMissing('users', ['email' => 'second.admin@example.com']);
    }

    public function test_admin_cannot_promote_another_user_to_admin(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $candidate = User::factory()->candidate()->create();

        $this->putJson('/api/admin/users/'.$candidate->id, [
            'name' => $candidate->name,
            'role' => 'ADMIN',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertDatabaseHas('users', [
            'id' => $candidate->id,
            'role' => 'CANDIDATE',
        ]);
    }

    public function test_admin_cannot_change_their_own_role(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->putJson('/api/admin/users/'.$admin->id, [
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => 'CANDIDATE',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('role');

        $this->assertDatabaseHas('users', [
            'id' => $admin->id,
            'role' => 'ADMIN',
        ]);
    }

    public function test_admin_cannot_delete_their_own_account(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->deleteJson('/api/admin/users/'.$admin->id)->assertUnprocessable();

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_admin_can_delete_another_user_and_revoke_their_tokens(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $candidate = User::factory()->candidate()->create();
        $candidate->createToken('test');

        $this->deleteJson('/api/admin/users/'.$candidate->id)->assertNoContent();

        $this->assertDatabaseMissing('users', ['id' => $candidate->id]);
        $this->assertDatabaseMissing('personal_access_tokens', [
            'tokenable_id' => $candidate->id,
            'tokenable_type' => User::class,
        ]);
    }

    public function test_admin_dashboard_returns_platform_counts_and_recent_users(): void
    {
        $admin = User::factory()->admin()->create();
        User::factory()->candidate()->count(2)->create();
        User::factory()->recruiter()->create();
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('data.users.total', 4)
            ->assertJsonPath('data.users.candidates', 2)
            ->assertJsonPath('data.users.recruiters', 1)
            ->assertJsonPath('data.users.admins', 1)
            ->assertJsonCount(4, 'data.recent_users')
            ->assertJsonCount(6, 'data.signups')
            ->assertJsonPath('data.signups.5.count', 4)
            ->assertJsonPath('data.offers.by_status.0.status', 'DRAFT')
            ->assertJsonPath('data.applications.by_status.0.status', 'PENDING')
            ->assertJsonStructure([
                'data' => [
                    'offers' => ['total', 'published', 'draft', 'closed', 'by_status'],
                    'applications' => ['total', 'pending', 'by_status'],
                    'organizations',
                    'signups',
                ],
            ]);
    }

    public function test_admin_cannot_assign_a_duplicate_email(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        User::factory()->create(['email' => 'taken@example.com']);

        $this->postJson('/api/admin/users', [
            'name' => 'Duplicate',
            'email' => 'taken@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => UserRole::Candidate->value,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }
}
