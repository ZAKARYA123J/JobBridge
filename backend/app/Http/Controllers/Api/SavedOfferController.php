<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OfferResource;
use App\Models\Offer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SavedOfferController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $offers = $request->user()
            ->savedOffers()
            ->visible()
            ->with(['organization', 'city', 'sector', 'skills', 'trainingDetail'])
            ->withCount('applications')
            ->withExists([
                'savedByUsers as is_saved' => fn ($query) => $query->where('user_id', $request->user()->id),
                'applications as has_applied' => fn ($query) => $query->where('user_id', $request->user()->id),
            ])
            ->latest('saved_offers.created_at')
            ->paginate(12);

        return OfferResource::collection($offers)->response();
    }

    public function store(Request $request, Offer $offer): JsonResponse
    {
        $request->user()->savedOffers()->syncWithoutDetaching([$offer->id]);

        return response()->json(['data' => ['saved' => true, 'offer_id' => $offer->id]]);
    }

    public function destroy(Request $request, Offer $offer): JsonResponse
    {
        $request->user()->savedOffers()->detach($offer->id);

        return response()->json(['data' => ['saved' => false, 'offer_id' => $offer->id]]);
    }
}
