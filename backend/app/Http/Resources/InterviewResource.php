<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InterviewResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'application_id' => $this->application_id,
            'scheduled_at' => $this->scheduled_at?->toISOString(),
            'duration_minutes' => $this->duration_minutes,
            'type' => $this->type?->value,
            'type_label' => $this->type?->label(),
            'status' => $this->status?->value,
            'status_label' => $this->status?->label(),
            'location' => $this->location,
            'meeting_link' => $this->meeting_link,
            'video_room_id' => $this->videoRoomId(),
            'video_call_path' => $this->type?->value === 'ONLINE' ? '/interviews/'.$this->id.'/call' : null,
            'video_started_at' => $this->video_started_at?->toISOString(),
            'video_ended_at' => $this->video_ended_at?->toISOString(),
            'instructions' => $this->instructions,
            'reschedule_message' => $this->reschedule_message,
            'response_message' => $this->response_message,
            'responded_at' => $this->responded_at?->toISOString(),
            'application' => new ApplicationResource($this->whenLoaded('application')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
