<?php

namespace App\Models;

use App\InterviewStatus;
use App\InterviewType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Interview extends Model
{
    use HasFactory;

    /** @var array<int, string> */
    protected $fillable = [
        'application_id',
        'created_by',
        'scheduled_at',
        'duration_minutes',
        'type',
        'status',
        'location',
        'meeting_link',
        'video_room_id',
        'video_started_at',
        'video_ended_at',
        'instructions',
        'reschedule_message',
        'response_message',
        'responded_at',
        'reminder_sent_at',
    ];

    /** @var array<string, string> */
    protected $casts = [
        'type' => InterviewType::class,
        'status' => InterviewStatus::class,
        'scheduled_at' => 'datetime',
        'responded_at' => 'datetime',
        'reminder_sent_at' => 'datetime',
        'video_started_at' => 'datetime',
        'video_ended_at' => 'datetime',
        'duration_minutes' => 'integer',
    ];

    /** @var array<string, string> */
    protected $attributes = [
        'status' => 'SCHEDULED',
        'type' => 'ONLINE',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function videoRoomId(): string
    {
        return $this->video_room_id ?: 'interview-'.$this->id;
    }
}
