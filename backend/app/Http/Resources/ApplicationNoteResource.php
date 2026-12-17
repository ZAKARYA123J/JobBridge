<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ApplicationNoteResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'note' => $this->note,
            'recruiter' => $this->whenLoaded('recruiter', fn (): array => [
                'id' => $this->recruiter->id,
                'name' => $this->recruiter->name,
            ]),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
