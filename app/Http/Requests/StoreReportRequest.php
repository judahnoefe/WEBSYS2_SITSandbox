<?php

namespace App\Http\Requests;

use App\Models\Report;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reason' => [
                'required',
                Rule::in(Report::REASONS),
                // BR-04: one report per user per post.
                function (string $attribute, mixed $value, \Closure $fail) {
                    $alreadyReported = Report::where('post_id', $this->route('post')->id)
                        ->where('user_id', $this->user()->id)
                        ->exists();

                    if ($alreadyReported) {
                        $fail('You have already reported this post.');
                    }
                },
            ],
            // "Other" needs an explanation.
            'details' => ['nullable', 'string', 'max:500', 'required_if:reason,Other'],
        ];
    }

    public function messages(): array
    {
        return [
            'details.required_if' => 'Please describe the problem when you choose “Other”.',
        ];
    }
}
