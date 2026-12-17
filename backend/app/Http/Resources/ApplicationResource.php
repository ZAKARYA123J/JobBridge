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
        return [
            'id' => $this->id,
            'status' => $this->status?->value,
            'status_label' => $this->status?->label(),
            'cover_letter' => $this->cover_letter,
            'cv_url' => $this->cv_path ? route('applications.cv', $this) : null,
            'video_url' => $this->video_url,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'offer' => new OfferResource($this->whenLoaded('offer')),
            'user' => new UserResource($this->whenLoaded('user')),
        ];
    }
}
