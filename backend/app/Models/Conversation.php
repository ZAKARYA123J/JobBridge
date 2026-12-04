<?php

namespace App\Models;

use Database\Factories\ConversationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Conversation extends Model
{
    /** @use HasFactory<ConversationFactory> */
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = [
        'candidate_id',
        'recruiter_id',
        'offer_id',
        'last_message_at',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'last_message_at' => 'datetime',
    ];

    public function candidate(): BelongsTo
    {
        return $this->belongsTo(User::class, 'candidate_id');
    }

    public function recruiter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recruiter_id');
    }

    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    public function latestMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    /**
     * @return array<int, int>
     */
    public function participantIds(): array
    {
        return [$this->candidate_id, $this->recruiter_id];
    }

    public function hasParticipant(User $user): bool
    {
        return in_array($user->id, $this->participantIds(), true);
    }

    public function otherParticipantFor(User $user): ?User
    {
        if ($user->id === $this->candidate_id) {
            return $this->recruiter;
        }

        if ($user->id === $this->recruiter_id) {
            return $this->candidate;
        }

        return null;
    }
}
