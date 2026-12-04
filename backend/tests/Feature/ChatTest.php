<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OfferStatus;
use App\OrganizationRole;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_candidate_can_start_a_conversation_from_an_offer(): void
    {
        $organization = Organization::factory()->create();
        $recruiter = User::factory()->recruiter()->create();
        $organization->users()->attach($recruiter, ['role' => OrganizationRole::Owner->value]);
        $offer = Offer::factory()->create([
            'organization_id' => $organization->id,
            'status' => OfferStatus::Published,
        ]);
        $candidate = User::factory()->candidate()->create();
        Sanctum::actingAs($candidate);

        $response = $this->postJson('/api/conversations', ['offer_id' => $offer->id]);

        $response->assertCreated()
            ->assertJsonPath('data.participant.id', $recruiter->id)
            ->assertJsonPath('data.offer.id', $offer->id);

        $this->assertDatabaseHas('conversations', [
            'candidate_id' => $candidate->id,
            'recruiter_id' => $recruiter->id,
            'offer_id' => $offer->id,
        ]);
    }

    public function test_recruiter_can_start_a_conversation_with_a_candidate(): void
    {
        $recruiter = User::factory()->recruiter()->create();
        $candidate = User::factory()->candidate()->create();
        Sanctum::actingAs($recruiter);

        $this->postJson('/api/conversations', ['participant_id' => $candidate->id])
            ->assertCreated()
            ->assertJsonPath('data.participant.id', $candidate->id);
    }

    public function test_only_participants_can_read_a_conversation(): void
    {
        $conversation = Conversation::factory()->create();
        $stranger = User::factory()->create();
        Sanctum::actingAs($stranger);

        $this->getJson('/api/conversations/'.$conversation->id.'/messages')->assertForbidden();
    }

    public function test_messages_are_delivered_with_unread_counts_and_can_be_marked_as_read(): void
    {
        $candidate = User::factory()->candidate()->create();
        $recruiter = User::factory()->recruiter()->create();
        $conversation = Conversation::factory()->create([
            'candidate_id' => $candidate->id,
            'recruiter_id' => $recruiter->id,
        ]);

        Sanctum::actingAs($candidate);

        $this->postJson('/api/conversations/'.$conversation->id.'/messages', [
            'body' => 'Hello, I would like to know more about the role.',
        ])->assertCreated()
            ->assertJsonPath('data.body', 'Hello, I would like to know more about the role.');

        Sanctum::actingAs($recruiter);

        $this->getJson('/api/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.unread_count', 1);

        $this->getJson('/api/conversations/'.$conversation->id.'/messages')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson('/api/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.unread_count', 0);
    }

    public function test_candidates_cannot_start_an_admin_conversation(): void
    {
        $admin = User::factory()->admin()->create();
        $candidate = User::factory()->candidate()->create();
        Sanctum::actingAs($candidate);

        $this->postJson('/api/conversations', ['participant_id' => $admin->id])
            ->assertStatus(422);
    }
}
