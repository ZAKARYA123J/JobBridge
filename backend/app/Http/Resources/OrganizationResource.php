<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class OrganizationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $logoUrl = null;
        if ($this->logo) {
            $logoUrl = Str::startsWith($this->logo, ['http://', 'https://', '/'])
                ? $this->logo
                : Storage::disk('public')->url($this->logo);
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'logo' => $logoUrl,
            'website' => $this->website,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->address,
            'verified' => (bool) $this->verified,
            'offers_count' => $this->when(isset($this->offers_count), (int) $this->offers_count),
            'users_count' => $this->when(isset($this->users_count), (int) $this->users_count),
            'pivot_role' => $this->whenPivotLoaded('organization_user', fn () => $this->pivot->role),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
