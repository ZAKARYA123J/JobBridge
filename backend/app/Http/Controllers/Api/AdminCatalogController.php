<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CityResource;
use App\Http\Resources\SectorResource;
use App\Http\Resources\SkillResource;
use App\Models\City;
use App\Models\Sector;
use App\Models\Skill;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AdminCatalogController extends Controller
{
    public function storeSkill(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:skills,name'],
        ]);

        $skill = Skill::create([
            'name' => $data['name'],
            'slug' => Skill::generateSlug($data['name']),
        ]);

        return (new SkillResource($skill))->response()->setStatusCode(201);
    }

    public function destroySkill(Skill $skill): Response
    {
        $skill->delete();

        return response()->noContent();
    }

    public function storeSector(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name_fr' => ['required', 'string', 'max:255'],
            'name_ar' => ['nullable', 'string', 'max:255'],
        ]);

        $sector = Sector::create([
            'name_fr' => $data['name_fr'],
            'name_ar' => $data['name_ar'] ?? null,
            'slug' => Sector::generateSlug($data['name_fr']),
        ]);

        return (new SectorResource($sector))->response()->setStatusCode(201);
    }

    public function destroySector(Sector $sector): Response
    {
        $sector->delete();

        return response()->noContent();
    }

    public function storeCity(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name_fr' => ['required', 'string', 'max:255'],
            'name_ar' => ['nullable', 'string', 'max:255'],
        ]);

        $city = City::create([
            'name_fr' => $data['name_fr'],
            'name_ar' => $data['name_ar'] ?? null,
            'slug' => City::generateSlug($data['name_fr']),
        ]);

        return (new CityResource($city))->response()->setStatusCode(201);
    }

    public function destroyCity(City $city): Response
    {
        $city->delete();

        return response()->noContent();
    }
}
