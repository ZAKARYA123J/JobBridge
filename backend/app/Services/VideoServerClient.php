<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class VideoServerClient
{
    public function __construct(private readonly VideoRequestSigner $signer) {}

    public function closeInterview(int $interviewId, string $reason = 'closed'): void
    {
        $baseUrl = rtrim((string) config('services.video.internal_url'), '/');
        $secret = (string) config('services.video.internal_secret');
        if ($baseUrl === '' || $secret === '') {
            return;
        }

        $internalPath = '/internal/v1/interviews/'.$interviewId.'/close';
        $path = $this->pathWithBase($baseUrl, $internalPath);
        $body = json_encode(['reason' => $reason], JSON_UNESCAPED_SLASHES);

        $this->post($baseUrl.$internalPath, $path, $body, $secret, [
            'interview_id' => $interviewId,
            'reason' => $reason,
        ]);
    }

    public function revokeToken(string $jti, int $ttlSeconds = 3600): void
    {
        $baseUrl = rtrim((string) config('services.video.internal_url'), '/');
        $secret = (string) config('services.video.internal_secret');
        if ($baseUrl === '' || $secret === '') {
            return;
        }

        $internalPath = '/internal/v1/revoke-token';
        $path = $this->pathWithBase($baseUrl, $internalPath);
        $body = json_encode(['jti' => $jti, 'ttl_seconds' => $ttlSeconds], JSON_UNESCAPED_SLASHES);

        $this->post($baseUrl.$internalPath, $path, $body, $secret, [
            'jti' => $jti,
        ]);
    }

    /**
     * @param  array<string, mixed>  $logContext
     */
    private function post(string $url, string $signedPath, string $body, string $secret, array $logContext): void
    {
        $timestamp = now()->getTimestamp();
        $headers = [
            'Accept' => 'application/json',
            'Content-Type' => 'application/json',
            'X-JobBridge-Timestamp' => (string) $timestamp,
            'X-JobBridge-Signature' => $this->signer->sign($secret, $timestamp, 'POST', $signedPath, $body),
        ];

        try {
            $response = Http::timeout(5)
                ->connectTimeout(2)
                ->withHeaders($headers)
                ->withBody($body, 'application/json')
                ->post($url);

            if (! $response->successful()) {
                Log::warning('Video server internal request failed', $logContext + ['status' => $response->status()]);
            }
        } catch (Throwable $exception) {
            Log::warning('Video server internal request failed', $logContext + ['error' => $exception->getMessage()]);
        }
    }

    private function pathWithBase(string $baseUrl, string $internalPath): string
    {
        $basePath = rtrim((string) (parse_url($baseUrl, PHP_URL_PATH) ?: ''), '/');

        return $basePath.$internalPath;
    }
}
