<?php

namespace App\Http\Requests;

use App\Rules\InstitutionalEmail;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => strtolower(trim((string) $this->input('email'))),
        ]);
    }

    public function rules(): array
    {
        $user = $this->user();
        // Students stay @s.ubaguio.edu and educators/admins stay @e.ubaguio.edu,
        // because the role was derived from the domain at registration.
        $domain = $user->isStudent() ? '@s.ubaguio.edu' : '@e.ubaguio.edu';

        return [
            'first_name' => ['required', 'string', 'max:60'],
            'last_name' => ['required', 'string', 'max:60'],
            'email' => [
                'required', 'string', 'email', 'max:255',
                new InstitutionalEmail,
                'ends_with:'.$domain,
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'program_id' => ['required', 'integer', 'exists:programs,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.ends_with' => 'Your email must stay on the :values domain.',
        ];
    }

    public function attributes(): array
    {
        return ['program_id' => 'program'];
    }
}
