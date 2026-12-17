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

        $viewer = $request->user('sanctum') ?? $request->user();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'logo' => $logoUrl,
            'industry' => $this->industry,
            'company_size' => $this->company_size,
            'founded_year' => $this->founded_year,
            'website' => $this->website,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->address,
            'region' => $this->region,
            'verified' => (bool) $this->verified,
            'offers_count' => $this->when(isset($this->offers_count), (int) $this->offers_count),
            'users_count' => $this->when(isset($this->users_count), (int) $this->users_count),
            'followers_count' => $this->when(isset($this->followers_count), (int) $this->followers_count),
            'is_following' => $this->when($viewer !== null, function () use ($viewer): bool {
                if (isset($this->is_following)) {
                    return (bool) $this->is_following;
                }

                return $this->followers()->whereKey($viewer->getKey())->exists();
            }),
            'offers' => OfferResource::collection($this->whenLoaded('offers')),
            'pivot_role' => $this->whenPivotLoaded('organization_user', fn () => $this->pivot->role),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
