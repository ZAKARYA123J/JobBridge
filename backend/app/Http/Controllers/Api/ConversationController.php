<?php

namespace App\Http\Controllers\Api;

use App\Events\MessageSent;
use App\Http\Controllers\Controller;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\MessageResource;
use App\Http\Resources\UserResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\UserRole;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ConversationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $conversations = Conversation::query()
            ->with(['candidate', 'recruiter', 'offer', 'latestMessage.sender'])
            ->where(function ($query) use ($user): void {
                $query->where('candidate_id', $user->id)
                    ->orWhere('recruiter_id', $user->id);
            })
            ->where(function ($query): void {
                $query->whereNull('offer_id')
                    ->orWhereHas('offer', fn ($offerQuery) => $offerQuery->visible());
            })
            ->withCount([
                'messages as unread_count' => fn ($query) => $query
                    ->where('sender_id', '!=', $user->id)
                    ->whereNull('read_at'),
            ])
            ->orderByRaw('COALESCE(last_message_at, conversations.created_at) DESC')
            ->limit(50)
            ->get();

        $conversations->each(function (Conversation $conversation) use ($user): void {
            $conversation->setRelation('other_user', $conversation->otherParticipantFor($user));
        });

        return ConversationResource::collection($conversations)->response();
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'participant_id' => ['nullable', 'integer', 'exists:users,id', 'required_without:offer_id'],
            'offer_id' => ['nullable', 'integer', 'exists:offers,id'],
        ]);

        $user = $request->user();

        abort_if($user->isAdmin(), 403, 'Administrators cannot start conversations.');

        if ($user->role === UserRole::Candidate) {
            if (! empty($data['participant_id'])) {
                $participant = User::findOrFail($data['participant_id']);
                abort_unless($participant->role === UserRole::Recruiter, 422, 'Candidates can only message recruiters.');
                $recruiterId = $participant->id;
            } else {
                $offer = Offer::query()
                    ->visible()
                    ->with('organization.users')
                    ->findOrFail($data['offer_id']);

                $participant = $offer->organization?->users
                    ->first(fn (User $member) => $member->role === UserRole::Recruiter);

                abort_unless($participant, 422, 'This company has no recruiter to contact yet.');

                $recruiterId = $participant->id;
            }

            $candidateId = $user->id;
        } elseif ($user->role === UserRole::Recruiter) {
            abort_unless(! empty($data['participant_id']), 422, 'Choose a candidate to message.');

            $participant = User::findOrFail($data['participant_id']);
            abort_unless($participant->role === UserRole::Candidate, 422, 'Recruiters can only message candidates.');

            $candidateId = $participant->id;
            $recruiterId = $user->id;
        } else {
            abort(403);
        }

        abort_if($candidateId === $recruiterId, 422, 'You cannot start a conversation with yourself.');

        $conversation = Conversation::firstOrCreate(
            ['candidate_id' => $candidateId, 'recruiter_id' => $recruiterId],
            ['offer_id' => $data['offer_id'] ?? null],
        );

        if (! empty($data['offer_id']) && $conversation->offer_id === null) {
            $conversation->update(['offer_id' => $data['offer_id']]);
        }

        $this->loadConversation($conversation, $user);

        return (new ConversationResource($conversation))->response()->setStatusCode(201);
    }

    public function messages(Request $request, Conversation $conversation): JsonResponse
    {
        Gate::authorize('view', $conversation);

        $this->markConversationRead($conversation, $request->user());

        $messages = $conversation->messages()
            ->with('sender')
            ->latest('id')
            ->limit(100)
            ->get()
            ->reverse()
            ->values();

        return MessageResource::collection($messages)->response();
    }

    public function send(Request $request, Conversation $conversation): JsonResponse
    {
        Gate::authorize('sendMessage', $conversation);

        $data = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $message = $conversation->messages()->create([
            'sender_id' => $request->user()->id,
            'body' => trim($data['body']),
        ]);

        $conversation->update(['last_message_at' => $message->created_at]);

        $message->load('sender');

        try {
            MessageSent::dispatch($message);
        } catch (\Throwable $exception) {
            report($exception);
        }

        return (new MessageResource($message))->response()->setStatusCode(201);
    }

    public function read(Request $request, Conversation $conversation): JsonResponse
    {
        Gate::authorize('view', $conversation);

        $count = $this->markConversationRead($conversation, $request->user());

        return response()->json(['data' => ['marked' => $count]]);
    }

    public function contacts(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->role === UserRole::Recruiter) {
            $contacts = $this->candidateContacts($user);
        } elseif ($user->role === UserRole::Candidate) {
            $contacts = $this->recruiterContacts($user);
        } elseif ($user->isAdmin()) {
            $contacts = User::query()->whereKeyNot($user->id)->orderBy('name')->limit(100)->get();
        } else {
            $contacts = collect();
        }

        return UserResource::collection($contacts)->response();
    }

    private function loadConversation(Conversation $conversation, User $user): void
    {
        $conversation->load(['candidate', 'recruiter', 'offer']);
        $conversation->loadCount([
            'messages as unread_count' => fn ($query) => $query
                ->where('sender_id', '!=', $user->id)
                ->whereNull('read_at'),
        ]);
        $conversation->setRelation('other_user', $conversation->otherParticipantFor($user));
    }

    private function markConversationRead(Conversation $conversation, User $user): int
    {
        return Message::query()
            ->where('conversation_id', $conversation->id)
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);
    }

    /**
     * @return Collection<int, User>
     */
    private function recruiterContacts(User $candidate)
    {
        $recruiters = Organization::query()
            ->whereHas('offers.applications', fn ($query) => $query->where('user_id', $candidate->id))
            ->with('users')
            ->get()
            ->flatMap(fn (Organization $organization) => $organization->users)
            ->filter(fn (User $user) => $user->role === UserRole::Recruiter)
            ->unique('id')
            ->values();

        if ($recruiters->isEmpty()) {
            $recruiters = User::query()
                ->where('role', UserRole::Recruiter)
                ->orderBy('name')
                ->limit(50)
                ->get();
        }

        return $recruiters->sortBy('name')->values();
    }

    /**
     * @return Collection<int, User>
     */
    private function candidateContacts(User $recruiter)
    {
        $organizationIds = $recruiter->organizations()->pluck('organizations.id');

        $candidates = User::query()
            ->where('role', UserRole::Candidate)
            ->whereHas('applications.offer', fn ($query) => $query->whereIn('organization_id', $organizationIds))
            ->orderBy('name')
            ->limit(100)
            ->get();

        return $candidates->unique('id')->values();
    }
}
