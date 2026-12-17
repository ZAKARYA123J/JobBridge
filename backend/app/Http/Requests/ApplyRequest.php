<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class ApplyRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'cover_letter' => ['nullable', 'string', 'max:5000'],
            'cv_id' => ['nullable', 'integer', 'exists:candidate_cvs,id'],
            'cv' => ['nullable', 'file', 'mimes:pdf,doc,docx', 'max:4096'],
            'answers' => ['nullable', 'array', 'max:20'],
            'answers.*' => ['nullable', 'string', 'max:2000'],
            'video' => ['nullable', 'file', 'mimes:mp4,mov,webm,ogv', 'max:25600'],
        ];
    }
}
