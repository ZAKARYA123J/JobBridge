<?php

namespace Tests\Feature;

use App\Models\Offer;
use App\Models\User;
use App\OfferStatus;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SavedOfferTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_can_save_and_unsave_an_offer(): void
    {
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        Sanctum::actingAs($candidate);

        $this->postJson('/api/saved-offers/'.$offer->id)
            ->assertOk()
            ->assertJsonPath('data.saved', true);

        $this->assertDatabaseHas('saved_offers', [
            'user_id' => $candidate->id,
            'offer_id' => $offer->id,
        ]);

        $this->deleteJson('/api/saved-offers/'.$offer->id)
            ->assertOk()
            ->assertJsonPath('data.saved', false);

        $this->assertDatabaseMissing('saved_offers', [
            'user_id' => $candidate->id,
            'offer_id' => $offer->id,
        ]);
    }

    public function test_saving_an_offer_twice_does_not_create_duplicates(): void
    {
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create();
        Sanctum::actingAs($candidate);

        $this->postJson('/api/saved-offers/'.$offer->id)->assertOk();
        $this->postJson('/api/saved-offers/'.$offer->id)->assertOk();

        $this->assertDatabaseCount('saved_offers', 1);
    }

    public function test_saved_offers_index_returns_only_the_candidates_saved_offers(): void
    {
        $candidate = User::factory()->candidate()->create();
        $offer = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $candidate->savedOffers()->attach($offer);
        Sanctum::actingAs($candidate);

        $ids = collect($this->getJson('/api/saved-offers')->json('data'))->pluck('id');

        $this->assertSame([$offer->id], $ids->all());
    }

    public function test_saved_offers_index_hides_legacy_training_offers(): void
    {
        $candidate = User::factory()->candidate()->create();
        $job = Offer::factory()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $training = Offer::factory()->training()->create([
            'status' => OfferStatus::Published,
            'published_at' => now(),
        ]);
        $candidate->savedOffers()->attach([$job->id, $training->id]);
        Sanctum::actingAs($candidate);

        $ids = collect($this->getJson('/api/saved-offers')->assertOk()->json('data'))->pluck('id');

        $this->assertSame([$job->id], $ids->all());
        $this->assertDatabaseHas('saved_offers', [
            'user_id' => $candidate->id,
            'offer_id' => $training->id,
        ]);
    }

    public function test_guest_cannot_access_saved_offers(): void
    {
        $this->getJson('/api/saved-offers')->assertUnauthorized();
    }
}
