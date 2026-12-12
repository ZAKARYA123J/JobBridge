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
}
