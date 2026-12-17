<?php

namespace App\Http\Controllers\Api;

use App\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\ApplicationResource;
use App\Http\Resources\ApplicationStatusHistoryResource;
use App\Http\Resources\InterviewResource;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\OfferResource;
use App\InterviewStatus;
use App\Models\Application;
use App\Models\ApplicationStatusHistory;
use App\Models\Interview;
use App\Models\Offer;
use App\Models\Organization;
use App\OfferStatus;
use App\OfferType;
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
            $completion = $user->profileCompletion();
            $applicationsQuery = $user->applications()->withVisibleOffer();
            $upcomingInterviews = Interview::query()
                ->whereHas('application', fn ($query) => $query->where('user_id', $user->id)->withVisibleOffer())
                ->where('scheduled_at', '>=', now())
                ->whereNotIn('status', [InterviewStatus::Cancelled->value, InterviewStatus::Declined->value])
                ->with(['application.offer.organization', 'application.user'])
                ->orderBy('scheduled_at')
                ->limit(5)
                ->get();

            $activity = ApplicationStatusHistory::query()
                ->whereHas('application', fn ($query) => $query->where('user_id', $user->id)->withVisibleOffer())
                ->with(['application.offer.organization', 'actor'])
                ->latest('created_at')
                ->limit(10)
                ->get();

            $publishedQuery = Offer::query()
                ->visible()
                ->published()
                ->notExpired()
                ->with(['organization', 'city', 'sector', 'skills', 'trainingDetail'])
                ->withExists([
                    'savedByUsers as is_saved' => fn ($query) => $query->where('user_id', $user->id),
                    'applications as has_applied' => fn ($query) => $query->where('user_id', $user->id),
                ]);

            $recommendedQuery = (clone $publishedQuery)->where('type', OfferType::Internship);
            if ($user->desired_internship_type) {
                $recommendedQuery->orderByRaw('case when internship_category = ? then 0 else 1 end', [$user->desired_internship_type]);
            }
            $technicalSkills = $user->technical_skills ?? [];
            if ($technicalSkills !== []) {
                $recommendedQuery->whereHas('skills', fn ($query) => $query->whereIn('name', $technicalSkills));
            }
            $recommended = $recommendedQuery->latest('published_at')->limit(6)->get();
            if ($recommended->isEmpty()) {
                $recommended = (clone $publishedQuery)
                    ->where('type', OfferType::Internship)
                    ->latest('published_at')
                    ->limit(6)
                    ->get();
            }

            return response()->json([
                'role' => UserRole::Candidate->value,
                'stats' => [
                    'applications' => (clone $applicationsQuery)->count(),
                    'saved_offers' => $user->savedOffers()->visible()->count(),
                    'pending_applications' => (clone $applicationsQuery)->where('status', ApplicationStatus::Pending)->count(),
                    'under_review_applications' => (clone $applicationsQuery)->where('status', ApplicationStatus::Reviewed)->count(),
                    'shortlisted_applications' => (clone $applicationsQuery)->where('status', ApplicationStatus::Shortlisted)->count(),
                    'accepted_applications' => (clone $applicationsQuery)->where('status', ApplicationStatus::Accepted)->count(),
                    'upcoming_interviews' => Interview::query()
                        ->whereHas('application', fn ($query) => $query->where('user_id', $user->id)->withVisibleOffer())
                        ->where('scheduled_at', '>=', now())
                        ->whereNotIn('status', [InterviewStatus::Cancelled->value, InterviewStatus::Declined->value])
                        ->count(),
                    'interviews' => (clone $applicationsQuery)->whereIn('status', [
                        ApplicationStatus::Shortlisted->value,
                        ApplicationStatus::InterviewScheduled->value,
                        ApplicationStatus::OfferSent->value,
                        ApplicationStatus::Accepted->value,
                    ])->count(),
                    'profile_completion' => $completion['percentage'],
                    'missing_profile_fields' => $completion['missing'],
                ],
                'profile_completion' => $completion,
                'applications_by_status' => $user->applications()
                    ->withVisibleOffer()
                    ->select('status', DB::raw('count(*) as total'))
                    ->groupBy('status')
                    ->pluck('total', 'status'),
                'recent_applications' => ApplicationResource::collection(
                    $user->applications()
                        ->withVisibleOffer()
                        ->with(['offer.organization', 'offer.city', 'offer.sector', 'statusHistory.actor', 'interviews'])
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
                'recommended_internships' => OfferResource::collection($recommended),
                'recent_opportunities' => OfferResource::collection(
                    (clone $publishedQuery)->latest('published_at')->limit(5)->get()
                ),
                'upcoming_interviews' => InterviewResource::collection($upcomingInterviews),
                'activity_timeline' => ApplicationStatusHistoryResource::collection($activity),
                'recent_notifications' => NotificationResource::collection(
                    $user->notifications()->latest()->limit(5)->get()
                ),
            ]);
        }

        $organizationIds = $user->isAdmin()
            ? Organization::pluck('id')->all()
            : $user->organizations()->pluck('organizations.id')->all();

        $offerQuery = Offer::whereIn('organization_id', $organizationIds)->visible();
        $applicationQuery = Application::withVisibleOffer()
            ->whereHas('offer', fn ($query) => $query->whereIn('organization_id', $organizationIds));

        $activeOfferQuery = fn () => (clone $offerQuery)
            ->where('status', OfferStatus::Published)
            ->where(function ($query): void {
                $query->whereNull('expires_at')->orWhere('expires_at', '>=', now());
            });

        $upcomingInterviews = Interview::query()
            ->whereHas('application.offer', fn ($query) => $query->whereIn('organization_id', $organizationIds))
            ->where('scheduled_at', '>=', now())
            ->whereNotIn('status', [InterviewStatus::Cancelled->value, InterviewStatus::Declined->value])
            ->with(['application.offer.organization', 'application.user'])
            ->orderBy('scheduled_at')
            ->limit(8)
            ->get();

        return response()->json([
            'role' => $user->role?->value,
            'stats' => [
                'organizations' => count($organizationIds),
                'offers' => (clone $offerQuery)->count(),
                'published_offers' => (clone $offerQuery)->where('status', 'PUBLISHED')->count(),
                'active_job_offers' => $activeOfferQuery()->where('type', OfferType::Job)->count(),
                'active_internship_offers' => $activeOfferQuery()->where('type', OfferType::Internship)->count(),
                'draft_offers' => (clone $offerQuery)->where('status', 'DRAFT')->count(),
                'closed_offers' => (clone $offerQuery)->whereIn('status', ['CLOSED', 'ARCHIVED'])->count(),
                'applications' => (clone $applicationQuery)->count(),
                'pending_applications' => (clone $applicationQuery)->where('status', 'PENDING')->count(),
                'new_applications' => (clone $applicationQuery)->where('status', 'PENDING')->count(),
                'awaiting_review' => (clone $applicationQuery)->whereIn('status', ['PENDING', 'REVIEWED'])->count(),
                'shortlisted_candidates' => (clone $applicationQuery)->where('status', 'SHORTLISTED')->count(),
                'upcoming_interviews' => Interview::query()
                    ->whereHas('application.offer', fn ($query) => $query->whereIn('organization_id', $organizationIds))
                    ->where('scheduled_at', '>=', now())
                    ->whereNotIn('status', [InterviewStatus::Cancelled->value, InterviewStatus::Declined->value])
                    ->count(),
            ],
            'applications_by_status' => (clone $applicationQuery)
                ->select('status', DB::raw('count(*) as total'))
                ->groupBy('status')
                ->pluck('total', 'status'),
            'recent_applications' => ApplicationResource::collection(
                (clone $applicationQuery)
                    ->with(['offer.organization', 'user', 'statusHistory.actor', 'interviews', 'notes.recruiter'])
                    ->latest()
                    ->limit(5)
                    ->get()
            ),
            'recent_offers' => OfferResource::collection(
                (clone $offerQuery)->with(['organization', 'city', 'sector'])->latest()->limit(5)->get()
            ),
            'upcoming_interviews' => InterviewResource::collection($upcomingInterviews),
        ]);
    }
}
