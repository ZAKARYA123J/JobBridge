<?php

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use App\OrganizationRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrganizationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_recruiter_can_create_their_first_organization(): void
    {
        $recruiter = User::factory()->recruiter()->create();

        Sanctum::actingAs($recruiter);

        $this->postJson('/api/organizations', [
            'name' => 'Acme Maroc',
            'description' => 'A company.',
        ])->assertCreated()
            ->assertJsonPath('data.name', 'Acme Maroc');

        $organization = Organization::where('name', 'Acme Maroc')->firstOrFail();

        $this->assertDatabaseHas('organization_user', [
            'organization_id' => $organization->id,
            'user_id' => $recruiter->id,
            'role' => OrganizationRole::Owner->value,
        ]);
    }

    public function test_recruiter_cannot_create_a_second_organization(): void
    {
        $recruiter = User::factory()->recruiter()->create();
        $organization = Organization::factory()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);

        Sanctum::actingAs($recruiter);

        $this->postJson('/api/organizations', [
            'name' => 'Another Company',
        ])->assertForbidden();

        $this->assertDatabaseMissing('organizations', ['name' => 'Another Company']);
        $this->assertSame(1, $recruiter->organizations()->count());
    }

    public function test_candidate_cannot_create_an_organization(): void
    {
        Sanctum::actingAs(User::factory()->candidate()->create());

        $this->postJson('/api/organizations', [
            'name' => 'Forbidden Company',
        ])->assertForbidden();

        $this->assertDatabaseMissing('organizations', ['name' => 'Forbidden Company']);
    }

    public function test_organization_owner_can_update_details_and_manage_recruiter_members(): void
    {
        $owner = User::factory()->recruiter()->create();
        $teammate = User::factory()->recruiter()->create(['email' => 'teammate@example.com']);
        $candidate = User::factory()->candidate()->create(['email' => 'candidate@example.com']);
        $organization = Organization::factory()->create(['name' => 'Old Co']);
        $organization->users()->attach($owner, ['role' => OrganizationRole::Owner->value]);

        Sanctum::actingAs($owner);

        $this->putJson('/api/organizations/'.$organization->id, [
            'name' => 'Updated Co',
            'website' => 'https://updated.example.com',
        ])->assertOk()->assertJsonPath('data.name', 'Updated Co');

        $this->postJson('/api/organizations/'.$organization->id.'/members', [
            'email' => $candidate->email,
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->postJson('/api/organizations/'.$organization->id.'/members', [
            'email' => $teammate->email,
        ])->assertCreated()->assertJsonPath('data.email', 'teammate@example.com');

        $this->getJson('/api/organizations/'.$organization->id.'/members')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->deleteJson('/api/organizations/'.$organization->id.'/members/'.$owner->id)
            ->assertUnprocessable();

        $this->deleteJson('/api/organizations/'.$organization->id.'/members/'.$teammate->id)
            ->assertNoContent();
    }
}
