<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OfferResource extends JsonResource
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
            'title' => $this->title,
            'slug' => $this->slug,
            'summary' => $this->summary,
            'description' => $this->description,
            'type' => $this->type?->value,
            'type_label' => $this->type?->label(),
            'contract_type' => $this->contract_type?->value,
            'contract_type_label' => $this->contract_type?->label(),
            'internship_type' => $this->internship_type,
            'work_mode' => $this->work_mode?->value,
            'work_mode_label' => $this->work_mode?->label(),
            'experience' => $this->experience?->value,
            'experience_label' => $this->experience?->label(),
            'pay_min' => $this->pay_min,
            'pay_max' => $this->pay_max,
            'pay_period' => $this->pay_period?->value,
            'pay_period_label' => $this->pay_period?->label(),
            'duration_months' => $this->duration_months,
            'external_source' => $this->external_source,
            'source_url' => $this->source_url,
            'career_page' => (bool) $this->career_page,
            'is_demo' => (bool) $this->is_demo,
            'status' => $this->status?->value,
            'status_label' => $this->status?->label(),
            'published_at' => $this->published_at?->toISOString(),
            'expires_at' => $this->expires_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'organization' => new OrganizationResource($this->whenLoaded('organization')),
            'city' => new CityResource($this->whenLoaded('city')),
            'sector' => new SectorResource($this->whenLoaded('sector')),
            'skills' => SkillResource::collection($this->whenLoaded('skills')),
            'training_detail' => new TrainingDetailResource($this->whenLoaded('trainingDetail')),
            'applications_count' => $this->when(isset($this->applications_count), (int) $this->applications_count),
            'is_saved' => (bool) ($this->is_saved ?? false),
            'has_applied' => (bool) ($this->has_applied ?? false),
        ];
    }
}
