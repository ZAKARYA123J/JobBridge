<?php

namespace App\Services;

use App\InterviewStatus;
use App\InterviewType;
use App\Models\Interview;
use App\Models\User;
use App\UserRole;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class VideoInterviewTokenService
{
    /**
     * Issue a short-lived RS256-signed interview access token for an authorized participant.
     *
     * @return array<string, mixed>
     */
    public function issue(Interview $interview, User $user): array
    {
        $interview->loadMissing(['application.offer.organization', 'application.user']);
        $application = $interview->application;

        if (! $application || ! $application->offer) {
            throw new AuthorizationException('This interview is not available.');
        }

        $role = $this->resolveRole($interview, $user);
        if ($role === null) {
            throw new AuthorizationException('You are not authorized to join this interview.');
        }

        if ($interview->type !== InterviewType::Online) {
            throw ValidationException::withMessages([
                'interview' => ['Video calls are only available for online interviews.'],
            ]);
        }

        if ($this->isUnavailable($interview)) {
            abort(403, 'This interview is no longer available.');
        }

        $roomId = $interview->videoRoomId();
        if (! $interview->video_room_id) {
            $interview->forceFill(['video_room_id' => $roomId])->save();
        }

        $ttl = max(60, (int) config('services.video.token_ttl', 300));
        $now = now()->getTimestamp();
        $expiresAt = $now + $ttl;
        $claims = [
            'iss' => (string) config('services.video.jwt_issuer', 'jobbridge-video'),
            'aud' => (string) config('services.video.jwt_audience', 'jobbridge-video'),
            'sub' => (string) $user->id,
            'user_id' => $user->id,
            'interview_id' => $interview->id,
            'room_id' => $roomId,
            'role' => $role,
            'name' => $user->name,
            'iat' => $now,
            'nbf' => $now,
            'exp' => $expiresAt,
            'jti' => (string) Str::uuid(),
        ];

        $token = $this->signJwt($claims);
        $websocketUrl = rtrim((string) config('services.video.websocket_url', 'ws://localhost:8080/ws'), '/');

        return [
            'token' => $token,
            'token_type' => 'Bearer',
            'expires_in' => $ttl,
            'expires_at' => now()->setTimestamp($expiresAt)->toISOString(),
            'interview_id' => $interview->id,
            'room_id' => $roomId,
            'role' => $role,
            'participant' => [
                'id' => $user->id,
                'name' => $user->name,
                'role' => $role,
            ],
            'websocket_url' => $websocketUrl,
        ];
    }

    private function resolveRole(Interview $interview, User $user): ?string
    {
        $application = $interview->application;

        if ($application->user_id === $user->id && $user->role === UserRole::Candidate) {
            return 'candidate';
        }

        $organization = $application->offer?->organization;
        if ($organization && (in_array($user->role, [UserRole::Recruiter, UserRole::Admin], true)) && $user->manages($organization)) {
            return 'recruiter';
        }

        return null;
    }

    private function isUnavailable(Interview $interview): bool
    {
        if ($interview->video_ended_at !== null) {
            return true;
        }

        return in_array($interview->status, [
            InterviewStatus::Cancelled,
            InterviewStatus::Declined,
            InterviewStatus::Completed,
        ], true);
    }

    /**
     * @param  array<string, mixed>  $claims
     */
    private function signJwt(array $claims): string
    {
        $keyPath = (string) config('services.video.jwt_private_key_path');
        if ($keyPath !== '' && ! str_starts_with($keyPath, '/')) {
            $keyPath = base_path($keyPath);
        }
        if ($keyPath === '' || ! is_readable($keyPath)) {
            throw new RuntimeException('Video interview signing key is not configured.');
        }

        $privateKey = openssl_pkey_get_private((string) file_get_contents($keyPath));
        if ($privateKey === false) {
            throw new RuntimeException('Video interview signing key is invalid.');
        }

        $header = ['alg' => 'RS256', 'typ' => 'JWT'];
        $segments = [
            $this->base64UrlEncode((string) json_encode($header, JSON_UNESCAPED_SLASHES)),
            $this->base64UrlEncode((string) json_encode($claims, JSON_UNESCAPED_SLASHES)),
        ];
        $signingInput = implode('.', $segments);
        $signature = '';
        if (! openssl_sign($signingInput, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Could not sign the video interview access token.');
        }

        return $signingInput.'.'.$this->base64UrlEncode($signature);
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
