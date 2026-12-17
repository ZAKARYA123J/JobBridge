<?php

namespace App\Http\Controllers\Api;

use App\ApplicationStatus;
use App\ContractType;
use App\EducationLevel;
use App\ExperienceLevel;
use App\Http\Controllers\Controller;
use App\Http\Resources\CityResource;
use App\Http\Resources\OrganizationResource;
use App\Http\Resources\SectorResource;
use App\Http\Resources\SkillResource;
use App\InternshipCategory;
use App\InterviewStatus;
use App\InterviewType;
use App\Models\City;
use App\Models\Organization;
use App\Models\Sector;
use App\Models\Skill;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\TrainingFormat;
use App\TrainingLevel;
use App\WorkMode;
use Illuminate\Http\JsonResponse;

class CatalogController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'cities' => CityResource::collection(City::orderBy('name_fr')->get()),
            'sectors' => SectorResource::collection(Sector::orderBy('name_fr')->get()),
            'skills' => SkillResource::collection(Skill::orderBy('name')->get()),
            'organizations' => OrganizationResource::collection(
                Organization::withCount('offers')->orderBy('name')->get()
            ),
            'types' => OfferType::options(),
            'contract_types' => ContractType::options(),
            'work_modes' => WorkMode::options(),
            'experience_levels' => ExperienceLevel::options(),
            'internship_categories' => InternshipCategory::options(),
            'education_levels' => EducationLevel::options(),
            'interview_types' => InterviewType::options(),
            'interview_statuses' => InterviewStatus::options(),
            'company_sizes' => [
                ['value' => 'STARTUP', 'label' => 'Startup (1-10)'],
                ['value' => 'SMALL', 'label' => 'Small (11-50)'],
                ['value' => 'MEDIUM', 'label' => 'Medium (51-200)'],
                ['value' => 'LARGE', 'label' => 'Large (200+)'],
            ],
            'language_levels' => [
                ['value' => 'BASIC', 'label' => 'Basic'],
                ['value' => 'INTERMEDIATE', 'label' => 'Intermediate'],
                ['value' => 'ADVANCED', 'label' => 'Advanced'],
                ['value' => 'NATIVE', 'label' => 'Native'],
            ],
            'pay_periods' => PayPeriod::options(),
            'offer_statuses' => OfferStatus::options(),
            'application_statuses' => ApplicationStatus::options(),
            'training_formats' => TrainingFormat::options(),
            'training_levels' => TrainingLevel::options(),
        ]);
    }
}
