<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\InterviewStatus;
use App\Models\Interview;
use App\Services\VideoRequestSigner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class VideoEventController extends Controller
{
    public function handle(Request $request, VideoRequestSigner $signer): JsonResponse
    {
        $secret = (string) config('services.video.internal_secret');
        if ($secret === '') {
            abort(503, 'Video webhook is not configured.');
        }

        $rawBody = $request->getContent();
        $timestampHeader = $request->header('X-JobBridge-Timestamp');
        $signatureHeader = (string) $request->header('X-JobBridge-Signature');
        $timestamp = is_numeric($timestampHeader) ? (int) $timestampHeader : 0;
        $tolerance = max(30, (int) config('services.video.webhook_tolerance', 300));
        $path = '/'.ltrim($request->path(), '/');

        if (! $signer->verify($secret, $timestamp, $request->method(), $path, $rawBody, $signatureHeader, $tolerance)) {
            abort(401, 'Invalid signature.');
        }

        $payload = json_decode($rawBody, true);
        if (! is_array($payload)) {
            abort(422, 'Invalid webhook payload.');
        }

        $data = Validator::make($payload, [
            'event_id' => ['required', 'string', 'max:128'],
            'type' => ['required', 'string', 'max:100'],
            'occurred_at' => ['nullable', 'string', 'max:64'],
            'interview_id' => ['required', 'integer', 'min:1'],
            'room_id' => ['nullable', 'string', 'max:255'],
            'participant' => ['nullable', 'array'],
            'participant.user_id' => ['nullable', 'integer'],
            'participant.role' => ['nullable', 'string', 'max:32'],
            'participant.name' => ['nullable', 'string', 'max:255'],
            'data' => ['nullable', 'array'],
        ])->validate();

        $interview = Interview::find($data['interview_id']);
        if (! $interview) {
            abort(404, 'Interview not found.');
        }

        match ($data['type']) {
            'interview.started' => $this->markStarted($interview),
            'interview.ended' => $this->markEnded($interview),
            default => Log::info('Video interview event received', [
                'event_id' => $data['event_id'],
                'type' => $data['type'],
                'interview_id' => $interview->id,
                'participant_role' => $data['participant']['role'] ?? null,
                'participant_user_id' => $data['participant']['user_id'] ?? null,
            ]),
        };

        return response()->json([
            'data' => [
                'event_id' => $data['event_id'],
                'type' => $data['type'],
                'status' => 'processed',
            ],
        ]);
    }

    private function markStarted(Interview $interview): void
    {
        if ($interview->video_started_at === null) {
            $interview->video_started_at = now();
            $interview->save();
        }
    }

    private function markEnded(Interview $interview): void
    {
        if ($interview->video_ended_at === null) {
            $interview->video_ended_at = now();
        }

        if (! in_array($interview->status, [InterviewStatus::Cancelled, InterviewStatus::Declined], true)) {
            $interview->status = InterviewStatus::Completed;
        }
        $interview->save();
    }
}
