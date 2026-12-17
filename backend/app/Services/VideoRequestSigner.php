<?php

namespace App\Services;

use Illuminate\Support\Str;

class VideoRequestSigner
{
    /**
     * Sign a Laravel <-> Go internal request.
     */
    public function sign(string $secret, int $timestamp, string $method, string $path, string $body): string
    {
        $canonical = $timestamp."\n".Str::upper($method)."\n".$path."\n".$body;

        return 'sha256='.hash_hmac('sha256', $canonical, $secret);
    }

    public function verify(
        string $secret,
        int $timestamp,
        string $method,
        string $path,
        string $body,
        string $providedSignature,
        int $timestampToleranceSeconds,
    ): bool {
        if ($secret === '' || $timestamp <= 0 || $providedSignature === '') {
            return false;
        }

        if ($timestampToleranceSeconds > 0 && abs(now()->getTimestamp() - $timestamp) > $timestampToleranceSeconds) {
            return false;
        }

        $expected = $this->sign($secret, $timestamp, $method, $path, $body);

        return hash_equals($expected, $providedSignature);
    }
}
