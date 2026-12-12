<?php

namespace App\Http\Controllers\Api;

use App\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AdminUserResource;
use App\Models\Application;
use App\Models\Offer;
use App\Models\Organization;
use App\Models\User;
use App\OfferStatus;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $usersByRole = User::query()
            ->select('role', DB::raw('count(*) as total'))
            ->groupBy('role')
            ->pluck('total', 'role');

        $offersByStatus = Offer::query()
            ->select('status', DB::raw('count(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        return response()->json([
            'data' => [
                'users' => [
                    'total' => User::count(),
                    'candidates' => (int) ($usersByRole[UserRole::Candidate->value] ?? 0),
                    'recruiters' => (int) ($usersByRole[UserRole::Recruiter->value] ?? 0),
                    'admins' => (int) ($usersByRole[UserRole::Admin->value] ?? 0),
                ],
                'offers' => [
                    'total' => Offer::count(),
                    'published' => (int) ($offersByStatus[OfferStatus::Published->value] ?? 0),
                    'draft' => (int) ($offersByStatus[OfferStatus::Draft->value] ?? 0),
                    'closed' => (int) ($offersByStatus[OfferStatus::Closed->value] ?? 0),
                ],
                'applications' => [
                    'total' => Application::count(),
                    'pending' => Application::where('status', ApplicationStatus::Pending)->count(),
                ],
                'organizations' => Organization::count(),
                'recent_users' => AdminUserResource::collection(
                    User::query()
                        ->with('organizations')
                        ->withCount(['applications', 'savedOffers', 'organizations'])
                        ->latest()
                        ->limit(6)
                        ->get()
                ),
            ],
        ]);
    }
}
