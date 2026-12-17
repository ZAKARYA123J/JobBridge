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
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $usersByRole = User::query()
            ->select('role', DB::raw('count(*) as total'))
            ->groupBy('role')
            ->pluck('total', 'role');

        $offerQuery = Offer::query()->visible();
        $applicationQuery = Application::query()->withVisibleOffer();

        $offersByStatus = (clone $offerQuery)
            ->select('status', DB::raw('count(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $applicationsByStatus = (clone $applicationQuery)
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
                    'total' => (clone $offerQuery)->count(),
                    'published' => (int) ($offersByStatus[OfferStatus::Published->value] ?? 0),
                    'draft' => (int) ($offersByStatus[OfferStatus::Draft->value] ?? 0),
                    'closed' => (int) ($offersByStatus[OfferStatus::Closed->value] ?? 0),
                    'by_status' => $this->statusBreakdown(OfferStatus::cases(), $offersByStatus),
                ],
                'applications' => [
                    'total' => (clone $applicationQuery)->count(),
                    'pending' => (clone $applicationQuery)->where('status', ApplicationStatus::Pending)->count(),
                    'by_status' => $this->statusBreakdown(ApplicationStatus::cases(), $applicationsByStatus),
                ],
                'organizations' => Organization::count(),
                'signups' => $this->monthlySignups(),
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

    /**
     * @param  array<int, OfferStatus|ApplicationStatus>  $statuses
     * @param  Collection<string, int>  $counts
     * @return array<int, array{status: string, label: string, count: int}>
     */
    private function statusBreakdown(array $statuses, Collection $counts): array
    {
        return collect($statuses)
            ->map(fn (OfferStatus|ApplicationStatus $status): array => [
                'status' => $status->value,
                'label' => $status->label(),
                'count' => (int) ($counts[$status->value] ?? 0),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<int, array{month: string, count: int}>
     */
    private function monthlySignups(int $months = 6): array
    {
        return collect(range($months - 1, 0))
            ->map(function (int $offset): array {
                $start = now()->subMonthsNoOverflow($offset)->startOfMonth();
                $end = $start->copy()->endOfMonth();

                return [
                    'month' => $start->format('Y-m'),
                    'count' => User::whereBetween('created_at', [$start, $end])->count(),
                ];
            })
            ->values()
            ->all();
    }
}
