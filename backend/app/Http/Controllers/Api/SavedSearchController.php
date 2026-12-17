<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SavedSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SavedSearchController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $searches = $request->user()->savedSearches()->latest()->get()
            ->map(fn (SavedSearch $search): array => $this->serialize($search));

        return response()->json(['data' => $searches]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'filters' => ['required', 'array'],
            'alerts_enabled' => ['sometimes', 'boolean'],
        ]);

        $search = $request->user()->savedSearches()->create([
            'name' => trim($data['name']),
            'filters' => $data['filters'],
            'alerts_enabled' => $request->boolean('alerts_enabled', true),
        ]);

        return response()->json(['data' => $this->serialize($search)], 201);
    }

    public function update(Request $request, SavedSearch $savedSearch): JsonResponse
    {
        abort_unless($savedSearch->user_id === $request->user()->id, 404);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'alerts_enabled' => ['sometimes', 'boolean'],
            'filters' => ['sometimes', 'array'],
        ]);

        $savedSearch->update($data);

        return response()->json(['data' => $this->serialize($savedSearch->refresh())]);
    }

    public function destroy(Request $request, SavedSearch $savedSearch): Response
    {
        abort_unless($savedSearch->user_id === $request->user()->id, 404);

        $savedSearch->delete();

        return response()->noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(SavedSearch $search): array
    {
        return [
            'id' => $search->id,
            'name' => $search->name,
            'filters' => $search->filters ?? [],
            'alerts_enabled' => (bool) $search->alerts_enabled,
            'last_notified_at' => $search->last_notified_at?->toISOString(),
            'created_at' => $search->created_at?->toISOString(),
        ];
    }
}
