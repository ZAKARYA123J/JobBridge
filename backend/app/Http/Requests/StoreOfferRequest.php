<?php

namespace App\Http\Requests;

use App\ContractType;
use App\EducationLevel;
use App\ExperienceLevel;
use App\InternshipCategory;
use App\Models\Organization;
use App\OfferStatus;
use App\OfferType;
use App\PayPeriod;
use App\TrainingFormat;
use App\TrainingLevel;
use App\WorkMode;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreOfferRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $organization = Organization::find($this->integer('organization_id'));

        return $organization !== null && $this->user()?->manages($organization) === true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'organization_id' => ['required', 'integer', 'exists:organizations,id'],
            'type' => ['required', Rule::in(OfferType::selectableValues())],
            'title' => ['required', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:1000'],
            'description' => ['nullable', 'string', 'max:20000'],
            'contract_type' => ['nullable', Rule::enum(ContractType::class)],
            'internship_type' => ['nullable', 'string', 'max:255'],
            'internship_category' => ['nullable', Rule::enum(InternshipCategory::class)],
            'education_level' => ['nullable', Rule::enum(EducationLevel::class)],
            'start_date' => ['nullable', 'date'],
            'is_paid' => ['nullable', 'boolean'],
            'screening_questions' => ['sometimes', 'array', 'max:10'],
            'screening_questions.*' => ['string', 'max:500'],
            'work_mode' => ['nullable', Rule::enum(WorkMode::class)],
            'experience' => ['nullable', Rule::enum(ExperienceLevel::class)],
            'pay_min' => ['nullable', 'numeric', 'min:0'],
            'pay_max' => ['nullable', 'numeric', 'min:0', 'gte:pay_min'],
            'pay_period' => ['nullable', Rule::enum(PayPeriod::class), 'required_with:pay_min,pay_max'],
            'duration_months' => ['nullable', 'integer', 'min:1', 'max:120'],
            'city_id' => ['nullable', 'integer', 'exists:cities,id'],
            'sector_id' => ['nullable', 'integer', 'exists:sectors,id'],
            'external_source' => ['nullable', 'string', 'max:255'],
            'source_url' => ['nullable', 'url', 'max:2048'],
            'career_page' => ['sometimes', 'boolean'],
            'is_demo' => ['sometimes', 'boolean'],
            'status' => ['sometimes', Rule::enum(OfferStatus::class)],
            'published_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after_or_equal:published_at'],
            'skills' => ['sometimes', 'array', 'max:20'],
            'skills.*' => ['integer', 'exists:skills,id'],
            'training' => ['sometimes', 'array'],
            'training.provider' => ['nullable', 'string', 'max:255'],
            'training.format' => ['nullable', Rule::enum(TrainingFormat::class)],
            'training.level' => ['nullable', Rule::enum(TrainingLevel::class)],
            'training.duration_hours' => ['nullable', 'integer', 'min:1', 'max:2000'],
            'training.price' => ['nullable', 'numeric', 'min:0'],
            'training.is_free' => ['sometimes', 'boolean'],
            'training.certificate' => ['sometimes', 'boolean'],
            'training.start_date' => ['nullable', 'date'],
            'training.end_date' => ['nullable', 'date', 'after_or_equal:training.start_date'],
            'training.enrollment_url' => ['nullable', 'url', 'max:2048'],
        ];
    }
}
