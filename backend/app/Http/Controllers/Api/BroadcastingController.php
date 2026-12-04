<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;

class BroadcastingController extends Controller
{
    /**
     * Authorize a private channel for the current Bearer token.
     *
     * @return array<string, string>
     */
    public function authenticate(Request $request): array
    {
        return Broadcast::auth($request);
    }
}
