<?php

namespace Tests\Feature;

use App\Models\City;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\Skill;
use App\Models\User;
use App\OfferStatus;
use App\OrganizationRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OfferTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_public_index_only_returns_published_unexpired_offers(): void
    {
        $published = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
            'expires_at' => now()->addDay(),
        ]);
        $draft = Offer::factory()->draft()->create();
        $expired = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
            'expires_at' => now()->subDay(),
        ]);

        $response = $this->getJson('/api/offers?per_page=50')->assertOk();

        $ids = collect($response->json('data'))->pluck('id');

        $this->assertTrue($ids->contains($published->id));
        $this->assertFalse($ids->contains($draft->id));
        $this->assertFalse($ids->contains($expired->id));
    }

    public function test_index_filters_by_type_city_and_skill(): void
    {
        $city = City::factory()->create();
        $skill = Skill::factory()->create();
        $matching = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
            'city_id' => $city->id,
        ]);
        $matching->skills()->attach($skill);

        Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $response = $this->getJson('/api/offers?type=JOB&city_id='.$city->id.'&skills[]='.$skill->id)
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id');

        $this->assertSame([$matching->id], $ids->all());
    }

    public function test_candidate_cannot_create_offer(): void
    {
        Sanctum::actingAs(User::factory()->candidate()->create());

        $this->postJson('/api/offers', [
            'organization_id' => Organization::factory()->create()->id,
            'type' => 'JOB',
            'title' => 'Forbidden Offer',
        ])->assertForbidden();

        $this->assertDatabaseMissing('offers', ['title' => 'Forbidden Offer']);
    }

    public function test_recruiter_can_create_and_update_an_offer_for_their_organization(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        Sanctum::actingAs($recruiter);

        $response = $this->postJson('/api/offers', [
            'organization_id' => $organization->id,
            'type' => 'JOB',
            'title' => 'Senior Laravel Developer',
            'summary' => 'Join our platform team.',
            'contract_type' => 'CDI',
            'work_mode' => 'REMOTE',
            'experience' => 'SENIOR',
            'pay_min' => 12000,
            'pay_max' => 18000,
            'pay_period' => 'MONTH',
            'status' => 'PUBLISHED',
        ])->assertCreated()->assertJsonPath('data.status', 'PUBLISHED');

        $offerId = $response->json('data.id');

        $this->assertDatabaseHas('offers', [
            'id' => $offerId,
            'title' => 'Senior Laravel Developer',
            'organization_id' => $organization->id,
        ]);

        $this->putJson('/api/offers/'.$offerId, ['title' => 'Lead Laravel Developer'])
            ->assertOk()
            ->assertJsonPath('data.title', 'Lead Laravel Developer');

        $this->assertDatabaseHas('offers', [
            'id' => $offerId,
            'title' => 'Lead Laravel Developer',
        ]);
    }

    public function test_recruiter_cannot_update_an_offer_of_another_organization(): void
    {
        $offer = Offer::factory()->create();
        $outsider = User::factory()->recruiter()->create();
        $otherOrganization = Organization::factory()->create();
        $otherOrganization->users()->attach($outsider, ['role' => OrganizationRole::Owner->value]);
        Sanctum::actingAs($outsider);

        $this->putJson('/api/offers/'.$offer->id, ['title' => 'Hijacked'])
            ->assertForbidden();

        $this->assertDatabaseMissing('offers', ['title' => 'Hijacked']);
    }

    public function test_recruiter_index_includes_their_organization_drafts(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $draft = Offer::factory()->draft()->create(['organization_id' => $organization->id]);
        Sanctum::actingAs($recruiter);

        $ids = collect($this->getJson('/api/offers?per_page=50')->json('data'))->pluck('id');

        $this->assertTrue($ids->contains($draft->id));
    }

    public function test_mine_filter_authenticates_bearer_tokens_on_the_public_index(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);

        $ownDraft = Offer::factory()->draft()->create(['organization_id' => $organization->id]);
        $ownPublished = Offer::factory()->create([
            'organization_id' => $organization->id,
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $otherPublished = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $token = $recruiter->createToken('test')->plainTextToken;

        $ids = collect(
            $this->withHeader('Authorization', 'Bearer '.$token)
                ->getJson('/api/offers?mine=1&per_page=50')
                ->assertOk()
                ->json('data')
        )->pluck('id');

        $this->assertTrue($ids->contains($ownDraft->id));
        $this->assertTrue($ids->contains($ownPublished->id));
        $this->assertFalse($ids->contains($otherPublished->id));
    }

    public function test_offer_owner_can_view_their_draft_with_a_bearer_token(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $draft = Offer::factory()->draft()->create(['organization_id' => $organization->id]);

        $token = $recruiter->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/offers/'.$draft->id)
            ->assertOk()
            ->assertJsonPath('data.id', $draft->id);
    }

    public function test_guest_cannot_view_a_draft_offer(): void
    {
        $offer = Offer::factory()->draft()->create();

        $this->getJson('/api/offers/'.$offer->id)->assertForbidden();
    }

    public function test_guest_cannot_view_an_expired_published_offer(): void
    {
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now()->subDays(10),
            'expires_at' => now()->subDay(),
        ]);

        $this->getJson('/api/offers/'.$offer->id)->assertForbidden();
    }

    public function test_search_matches_organization_name_and_summary(): void
    {
        $organization = Organization::factory()->create(['name' => 'MarocCloud Solutions']);
        $offer = Offer::factory()->create([
            'organization_id' => $organization->id,
            'title' => 'Infrastructure Specialist',
            'summary' => 'Kubernetes and Linux cluster operations.',
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $this->getJson('/api/offers?q=MarocCloud')
            ->assertOk()
            ->assertJsonPath('data.0.id', $offer->id);

        $this->getJson('/api/offers?q=Kubernetes')
            ->assertOk()
            ->assertJsonPath('data.0.id', $offer->id);
    }

    public function test_recruiter_can_change_offer_status_and_delete_offer(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->draft()->create(['organization_id' => $organization->id]);

        Sanctum::actingAs($recruiter);

        $this->postJson('/api/offers/'.$offer->id.'/status', ['status' => OfferStatus::Published->value])
            ->assertOk()
            ->assertJsonPath('data.status', OfferStatus::Published->value);

        $this->deleteJson('/api/offers/'.$offer->id)->assertNoContent();
        $this->assertSoftDeleted('offers', ['id' => $offer->id]);
    }

    public function test_catalog_only_exposes_job_and_internship_offer_types(): void
    {
        $types = $this->getJson('/api/catalog')->assertOk()->json('types');

        $this->assertSame([
            ['value' => 'JOB', 'label' => 'Job'],
            ['value' => 'INTERNSHIP', 'label' => 'Internship'],
        ], $types);
    }

    public function test_recruiter_can_create_an_internship_offer(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        Sanctum::actingAs($recruiter);

        $response = $this->postJson('/api/offers', [
            'organization_id' => $organization->id,
            'type' => 'INTERNSHIP',
            'title' => 'Stage Développeur Laravel',
            'contract_type' => 'INTERNSHIP',
            'duration_months' => 6,
            'status' => 'PUBLISHED',
        ])->assertCreated()->assertJsonPath('data.type', 'INTERNSHIP');

        $this->assertDatabaseHas('offers', [
            'id' => $response->json('data.id'),
            'type' => 'INTERNSHIP',
            'contract_type' => 'INTERNSHIP',
        ]);
    }

    public function test_store_rejects_training_offer_type(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        Sanctum::actingAs($recruiter);

        $this->postJson('/api/offers', [
            'organization_id' => $organization->id,
            'type' => 'TRAINING',
            'title' => 'Legacy Training Offer',
        ])->assertUnprocessable()->assertJsonValidationErrors('type');

        $this->assertDatabaseMissing('offers', ['title' => 'Legacy Training Offer']);
    }

    public function test_index_filters_by_internship_type(): void
    {
        $internship = Offer::factory()->internship()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $response = $this->getJson('/api/offers?type=INTERNSHIP&per_page=50')->assertOk();
        $ids = collect($response->json('data'))->pluck('id');

        $this->assertSame([$internship->id], $ids->all());
    }

    public function test_index_rejects_training_type_filter(): void
    {
        $this->getJson('/api/offers?type=TRAINING')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('type');
    }

    public function test_index_hides_legacy_training_offers(): void
    {
        $job = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $training = Offer::factory()->training()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $ids = collect($this->getJson('/api/offers?per_page=50')->assertOk()->json('data'))->pluck('id');

        $this->assertContains($job->id, $ids->all());
        $this->assertNotContains($training->id, $ids->all());
        $this->assertDatabaseHas('offers', ['id' => $training->id, 'type' => 'TRAINING']);
    }

    public function test_show_hides_legacy_training_offers(): void
    {
        $training = Offer::factory()->training()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);

        $this->getJson('/api/offers/'.$training->id)->assertNotFound();
        $this->assertDatabaseHas('offers', ['id' => $training->id, 'type' => 'TRAINING']);
    }
}
