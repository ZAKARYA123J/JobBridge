<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApplicationResource;
use App\Http\Resources\OfferResource;
use App\Models\Application;
use App\Models\Offer;
use App\Models\Organization;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->role === UserRole::Candidate) {
            return response()->json([
                'role' => UserRole::Candidate->value,
                'stats' => [
                    'applications' => $user->applications()->withVisibleOffer()->count(),
                    'saved_offers' => $user->savedOffers()->visible()->count(),
                    'pending_applications' => $user->applications()->withVisibleOffer()->where('status', 'PENDING')->count(),
                    'interviews' => $user->applications()->withVisibleOffer()->whereIn('status', ['SHORTLISTED', 'ACCEPTED'])->count(),
                ],
                'applications_by_status' => $user->applications()
                    ->withVisibleOffer()
                    ->select('status', DB::raw('count(*) as total'))
                    ->groupBy('status')
                    ->pluck('total', 'status'),
                'recent_applications' => ApplicationResource::collection(
                    $user->applications()
                        ->withVisibleOffer()
                        ->with(['offer.organization', 'offer.city', 'offer.sector'])
                        ->latest()
                        ->limit(5)
                        ->get()
                ),
                'saved_offers' => OfferResource::collection(
                    $user->savedOffers()
                        ->visible()
                        ->with(['organization', 'city', 'sector', 'skills'])
                        ->latest('saved_offers.created_at')
                        ->limit(5)
                        ->get()
                ),
            ]);
        }

        $organizationIds = $user->isAdmin()
            ? Organization::pluck('id')->all()
            : $user->organizations()->pluck('organizations.id')->all();

        $offerQuery = Offer::whereIn('organization_id', $organizationIds)->visible();
        $applicationQuery = Application::withVisibleOffer()
            ->whereHas('offer', fn ($query) => $query->whereIn('organization_id', $organizationIds));

        return response()->json([
            'role' => $user->role?->value,
            'stats' => [
                'organizations' => count($organizationIds),
                'offers' => (clone $offerQuery)->count(),
                'published_offers' => (clone $offerQuery)->where('status', 'PUBLISHED')->count(),
                'draft_offers' => (clone $offerQuery)->where('status', 'DRAFT')->count(),
                'applications' => (clone $applicationQuery)->count(),
                'pending_applications' => (clone $applicationQuery)->where('status', 'PENDING')->count(),
            ],
            'applications_by_status' => (clone $applicationQuery)
                ->select('status', DB::raw('count(*) as total'))
                ->groupBy('status')
                ->pluck('total', 'status'),
            'recent_applications' => ApplicationResource::collection(
                (clone $applicationQuery)->with(['offer.organization', 'user'])->latest()->limit(5)->get()
            ),
            'recent_offers' => OfferResource::collection(
                (clone $offerQuery)->with(['organization', 'city', 'sector'])->latest()->limit(5)->get()
            ),
        ]);
    }
}
