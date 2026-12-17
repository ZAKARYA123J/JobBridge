<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminUserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $avatarUrl = null;
        if ($this->avatar_path) {
            $avatarUrl = Str::startsWith($this->avatar_path, ['http://', 'https://', '/'])
                ? $this->avatar_path
                : Storage::disk('public')->url($this->avatar_path);
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'headline' => $this->headline,
            'location' => $this->location,
            'website' => $this->website,
            'bio' => $this->bio,
            'avatar_url' => $avatarUrl,
            'role' => $this->role?->value,
            'role_label' => $this->role?->label(),
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'applications_count' => $this->whenCounted('applications'),
            'saved_offers_count' => $this->whenCounted('savedOffers'),
            'organizations_count' => $this->whenCounted('organizations'),
            'organizations' => OrganizationResource::collection($this->whenLoaded('organizations')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
