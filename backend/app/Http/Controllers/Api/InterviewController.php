<?php

namespace App\Http\Controllers\Api;

use App\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\InterviewResource;
use App\InterviewStatus;
use App\InterviewType;
use App\Models\Application;
use App\Models\Interview;
use App\Models\User;
use App\Notifications\DatabaseNotifier;
use App\Services\VideoServerClient;
use App\UserRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class InterviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(InterviewStatus::class)],
            'upcoming' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user();
        $query = Interview::query()
            ->whereHas('application', fn ($query) => $query->withVisibleOffer())
            ->with(['application.offer.organization', 'application.user'])
            ->orderBy('scheduled_at');

        if ($user->role === UserRole::Candidate) {
            $query->whereHas('application', fn ($query) => $query->where('user_id', $user->id));
        } elseif (! $user->isAdmin()) {
            $organizationIds = $user->organizations()->pluck('organizations.id');
            $query->whereHas('application.offer', fn ($query) => $query->whereIn('organization_id', $organizationIds));
        }

        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if ($request->boolean('upcoming')) {
            $query->where('scheduled_at', '>=', now())
                ->whereNotIn('status', [InterviewStatus::Cancelled->value, InterviewStatus::Declined->value]);
        }

        return InterviewResource::collection(
            $query->paginate($filters['per_page'] ?? 20)->withQueryString()
        )->response();
    }

    public function show(Request $request, Interview $interview): InterviewResource
    {
        $interview->loadMissing(['application.offer.organization', 'application.user']);
        $application = $interview->application;
        abort_unless($application && $application->offer, 404);

        $user = $request->user();
        $canView = $application->user_id === $user->id
            || $user->manages($application->offer->organization);
        abort_unless($canView, 403);

        return new InterviewResource($this->loadInterview($interview));
    }

    public function store(Request $request, Application $application): JsonResponse
    {
        Gate::authorize('update', $application);

        $data = $request->validate($this->rules());

        $interview = $application->interviews()->create([
            ...$data,
            'created_by' => $request->user()->id,
            'status' => InterviewStatus::Scheduled,
        ]);

        $this->syncApplicationStatus($application, $request->user(), ApplicationStatus::InterviewScheduled, 'Interview scheduled');

        $application->loadMissing(['user', 'offer']);
        DatabaseNotifier::send(
            $application->user,
            'Interview invitation',
            'You are invited to an interview for '.$application->offer->title.'.',
            '/interviews',
            'interview',
            ['interview_id' => $interview->id, 'application_id' => $application->id],
        );

        return (new InterviewResource($this->loadInterview($interview)))->response()->setStatusCode(201);
    }

    public function update(Request $request, Interview $interview, VideoServerClient $videoServer): InterviewResource
    {
        Gate::authorize('update', $interview->application);

        $data = $request->validate($this->rules(true));
        $wasRescheduled = isset($data['scheduled_at'])
            && $interview->scheduled_at?->getTimestamp() !== Carbon::parse($data['scheduled_at'])->getTimestamp();

        $interview->update([
            ...$data,
            ...($wasRescheduled ? [
                'status' => InterviewStatus::Scheduled,
                'reschedule_message' => null,
                'responded_at' => null,
            ] : []),
        ]);

        if ($wasRescheduled) {
            $videoServer->closeInterview($interview->id, 'rescheduled');
            $interview->loadMissing('application.user', 'application.offer');
            DatabaseNotifier::send(
                $interview->application->user,
                'Interview rescheduled',
                'Your interview for '.$interview->application->offer->title.' was rescheduled.',
                '/interviews',
                'interview',
                ['interview_id' => $interview->id, 'application_id' => $interview->application_id],
            );
        }

        return new InterviewResource($this->loadInterview($interview->refresh()));
    }

    public function cancel(Request $request, Interview $interview, VideoServerClient $videoServer): InterviewResource
    {
        Gate::authorize('update', $interview->application);

        $interview->update(['status' => InterviewStatus::Cancelled]);
        $videoServer->closeInterview($interview->id, 'cancelled');

        $interview->loadMissing('application.user', 'application.offer');
        DatabaseNotifier::send(
            $interview->application->user,
            'Interview cancelled',
            'Your interview for '.$interview->application->offer->title.' was cancelled.',
            '/interviews',
            'interview',
            ['interview_id' => $interview->id, 'application_id' => $interview->application_id],
        );

        return new InterviewResource($this->loadInterview($interview->refresh()));
    }

    public function respond(Request $request, Interview $interview, VideoServerClient $videoServer): InterviewResource
    {
        abort_unless($interview->application->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'status' => ['required', Rule::in([
                InterviewStatus::Accepted->value,
                InterviewStatus::Declined->value,
                InterviewStatus::RescheduleRequested->value,
            ])],
            'message' => ['nullable', 'string', 'max:2000'],
        ]);

        $status = InterviewStatus::from($data['status']);
        $interview->update([
            'status' => $status,
            'response_message' => $data['message'] ?? null,
            'reschedule_message' => $status === InterviewStatus::RescheduleRequested ? ($data['message'] ?? null) : null,
            'responded_at' => now(),
        ]);
        if ($status === InterviewStatus::Declined) {
            $videoServer->closeInterview($interview->id, 'declined');
        }

        $interview->loadMissing('application.offer.organization.users', 'application.user', 'application.offer');
        $title = match ($status) {
            InterviewStatus::Accepted => 'Interview accepted',
            InterviewStatus::Declined => 'Interview declined',
            default => 'Interview reschedule requested',
        };

        foreach ($interview->application->offer?->organization?->users ?? [] as $recipient) {
            DatabaseNotifier::send(
                $recipient,
                $title,
                $interview->application->user->name.' responded to the interview for '.$interview->application->offer->title.': '.$status->label().'.',
                '/interviews',
                'interview',
                ['interview_id' => $interview->id, 'application_id' => $interview->application_id],
            );
        }

        return new InterviewResource($this->loadInterview($interview->refresh()));
    }

    public function destroy(Interview $interview, VideoServerClient $videoServer): Response
    {
        Gate::authorize('update', $interview->application);

        $interviewId = $interview->id;
        $interview->delete();
        $videoServer->closeInterview($interviewId, 'deleted');

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function rules(bool $updating = false): array
    {
        $required = $updating ? 'sometimes' : 'required';

        return [
            'scheduled_at' => [$required, 'date', ...($updating ? [] : ['after:now'])],
            'duration_minutes' => ['sometimes', 'integer', 'min:15', 'max:480'],
            'type' => [$required, Rule::enum(InterviewType::class)],
            'location' => ['nullable', 'required_if:type,ON_SITE', 'string', 'max:255'],
            'meeting_link' => ['nullable', 'url', 'max:2048'],
            'instructions' => ['nullable', 'string', 'max:3000'],
        ];
    }

    private function syncApplicationStatus(Application $application, User $recruiter, ApplicationStatus $status, string $note): void
    {
        $previousStatus = $application->status;
        if ($previousStatus === $status) {
            return;
        }

        $application->update(['status' => $status]);
        $application->statusHistory()->create([
            'from_status' => $previousStatus,
            'to_status' => $status,
            'changed_by' => $recruiter->id,
            'note' => $note,
            'created_at' => now(),
        ]);
    }

    private function loadInterview(Interview $interview): Interview
    {
        return $interview->load([
            'application.offer.organization',
            'application.user',
            'application.statusHistory.actor',
            'application.interviews',
        ]);
    }
}
