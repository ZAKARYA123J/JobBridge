<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Interview;
use App\Services\VideoInterviewTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VideoInterviewController extends Controller
{
    public function token(Request $request, Interview $interview, VideoInterviewTokenService $tokens): JsonResponse
    {
        return response()->json(['data' => $tokens->issue($interview, $request->user())], 200, [
            'Cache-Control' => 'no-store, private',
        ]);
    }
}
