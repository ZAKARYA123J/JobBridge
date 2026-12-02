<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TrainingDetailResource extends JsonResource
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
            'provider' => $this->provider,
            'format' => $this->format?->value,
            'format_label' => $this->format?->label(),
            'level' => $this->level?->value,
            'level_label' => $this->level?->label(),
            'duration_hours' => $this->duration_hours,
            'price' => $this->price,
            'is_free' => (bool) $this->is_free,
            'certificate' => (bool) $this->certificate,
            'start_date' => $this->start_date?->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'enrollment_url' => $this->enrollment_url,
        ];
    }
}
