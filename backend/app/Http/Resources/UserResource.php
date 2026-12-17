<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UserResource extends JsonResource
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
            'has_default_cv' => (bool) $this->default_cv_path,
            'default_cv_filename' => $this->default_cv_filename,
            'profile_completed' => (bool) $this->profile_completed_at,
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'role' => $this->role?->value,
            'role_label' => $this->role?->label(),
            'organizations' => OrganizationResource::collection($this->whenLoaded('organizations')),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
