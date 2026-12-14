<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\City;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\Sector;
use App\Models\Skill;
use App\Models\User;
use App\OfferStatus;
use App\OrganizationRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminModerationTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_admin_can_list_verify_and_delete_organizations(): void
    {
        $admin = User::factory()->admin()->create();
        $organization = Organization::factory()->create(['name' => 'Atlas Tech', 'verified' => false]);
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/organizations?search=Atlas')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.verified', false);

        $this->patchJson('/api/admin/organizations/'.$organization->id.'/verify', ['verified' => true])
            ->assertOk()
            ->assertJsonPath('data.verified', true);

        $this->assertTrue($organization->fresh()->verified);

        $this->deleteJson('/api/admin/organizations/'.$organization->id)->assertNoContent();
        $this->assertDatabaseMissing('organizations', ['id' => $organization->id]);
    }

    public function test_admin_can_list_moderate_status_and_delete_offers(): void
    {
        $admin = User::factory()->admin()->create();
        $offer = Offer::factory()->draft()->create(['title' => 'Backend Engineer']);
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/offers?search=Backend')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->postJson('/api/admin/offers/'.$offer->id.'/status', ['status' => OfferStatus::Published->value])
            ->assertOk()
            ->assertJsonPath('data.status', OfferStatus::Published->value);

        $this->deleteJson('/api/admin/offers/'.$offer->id)->assertNoContent();
        $this->assertSoftDeleted('offers', ['id' => $offer->id]);
    }

    public function test_admin_can_manage_catalog_skills_sectors_and_cities(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $skillResponse = $this->postJson('/api/admin/skills', ['name' => 'Rust'])->assertCreated();
        $sectorResponse = $this->postJson('/api/admin/sectors', ['name_fr' => 'Énergie'])->assertCreated();
        $cityResponse = $this->postJson('/api/admin/cities', ['name_fr' => 'Oujda'])->assertCreated();

        $this->deleteJson('/api/admin/skills/'.$skillResponse->json('data.id'))->assertNoContent();
        $this->deleteJson('/api/admin/sectors/'.$sectorResponse->json('data.id'))->assertNoContent();
        $this->deleteJson('/api/admin/cities/'.$cityResponse->json('data.id'))->assertNoContent();

        $this->assertDatabaseMissing('skills', ['name' => 'Rust']);
        $this->assertDatabaseMissing('sectors', ['name_fr' => 'Énergie']);
        $this->assertDatabaseMissing('cities', ['name_fr' => 'Oujda']);
    }

    public function test_non_admin_cannot_access_moderation_or_catalog_admin_endpoints(): void
    {
        $recruiter = User::factory()->recruiter()->create();
        $organization = Organization::factory()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create(['organization_id' => $organization->id]);
        Sanctum::actingAs($recruiter);

        $this->getJson('/api/admin/organizations')->assertForbidden();
        $this->patchJson('/api/admin/organizations/'.$organization->id.'/verify', ['verified' => true])->assertForbidden();
        $this->getJson('/api/admin/offers')->assertForbidden();
        $this->postJson('/api/admin/offers/'.$offer->id.'/status', ['status' => 'CLOSED'])->assertForbidden();
        $this->postJson('/api/admin/skills', ['name' => 'Go'])->assertForbidden();
    }

    public function test_public_catalog_and_role_dashboards_return_expected_payloads(): void
    {
        City::factory()->create(['name_fr' => 'Casablanca']);
        Sector::factory()->create(['name_fr' => 'IT']);
        Skill::factory()->create(['name' => 'PHP']);
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create([
            'organization_id' => $organization->id,
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $candidate = User::factory()->candidate()->create();
        Application::factory()->create(['offer_id' => $offer->id, 'user_id' => $candidate->id]);

        $this->getJson('/api/catalog')
            ->assertOk()
            ->assertJsonStructure(['cities', 'sectors', 'skills', 'organizations', 'types', 'contract_types', 'work_modes']);

        Sanctum::actingAs($candidate);
        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('role', 'CANDIDATE')
            ->assertJsonPath('stats.applications', 1);

        Sanctum::actingAs($recruiter);
        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('role', 'RECRUITER')
            ->assertJsonPath('stats.offers', 1)
            ->assertJsonPath('stats.applications', 1);
    }
}
