<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ApplicationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $hasVideo = filled($this->video_path) || filled($this->video_url);
        $includeRecruiterFields = $this->relationLoaded('notes');

        return [
            'id' => $this->id,
            'offer_id' => $this->offer_id,
            'status' => $this->status?->value,
            'status_label' => $this->status?->label(),
            'cover_letter' => $this->cover_letter,
            'answers' => $this->answers ?? [],
            'cv_url' => $this->cv_path ? route('applications.cv', $this) : null,
            'cv_filename' => $this->cv_filename,
            'video_url' => $hasVideo ? route('applications.video', $this) : null,
            'has_video' => $hasVideo,
            'video_filename' => $this->video_filename,
            'rating' => $this->when($includeRecruiterFields, fn () => $this->rating),
            'withdrawn_at' => $this->withdrawn_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'offer' => new OfferResource($this->whenLoaded('offer')),
            'user' => new UserResource($this->whenLoaded('user')),
            'status_history' => ApplicationStatusHistoryResource::collection($this->whenLoaded('statusHistory')),
            'notes' => ApplicationNoteResource::collection($this->whenLoaded('notes')),
            'interviews' => InterviewResource::collection($this->whenLoaded('interviews')),
        ];
    }
}
