<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OfferResource;
use App\Models\Offer;
use App\OfferStatus;
use App\OfferType;
use App\Services\OfferAlertService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class AdminOfferController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::enum(OfferStatus::class)],
            'type' => ['nullable', Rule::in(OfferType::selectableValues())],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Offer::query()
            ->visible()
            ->with(['organization', 'city', 'sector'])
            ->withCount('applications');

        if ($search = trim((string) ($filters['search'] ?? ''))) {
            $query->where(function ($query) use ($search): void {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhereHas('organization', fn ($orgQuery) => $orgQuery->where('name', 'like', "%{$search}%"));
            });
        }

        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (isset($filters['type'])) {
            $query->where('type', $filters['type']);
        }

        return OfferResource::collection(
            $query->latest()->paginate($filters['per_page'] ?? 15)->withQueryString()
        )->response();
    }

    public function updateStatus(Request $request, Offer $offer, OfferAlertService $alerts): OfferResource
    {
        $status = OfferStatus::from($request->validate([
            'status' => ['required', Rule::enum(OfferStatus::class)],
        ])['status']);

        $previousStatus = $offer->status;
        $data = ['status' => $status];
        if ($status === OfferStatus::Published && $offer->published_at === null) {
            $data['published_at'] = now();
        }

        $offer->update($data);
        $offer->refresh();
        if ($offer->status === OfferStatus::Published && $previousStatus !== OfferStatus::Published) {
            $alerts->notifyPublished($offer);
        }

        return new OfferResource($offer->load(['organization', 'city', 'sector'])->loadCount('applications'));
    }

    public function destroy(Offer $offer): Response
    {
        $offer->delete();

        return response()->noContent();
    }
}
