<?php

namespace App\Http\Requests;

use App\Rules\InstitutionalEmail;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** Lowercase the email before the unique check so "A@s.ubaguio.edu" and "a@s.ubaguio.edu" collide. */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => strtolower(trim((string) $this->input('email'))),
        ]);
    }

    public function rules(): array
    {
        return [
            'first_name' => ['required', 'string', 'max:60'],
            'last_name' => ['required', 'string', 'max:60'],
            'email' => ['required', 'string', 'email', 'max:255', new InstitutionalEmail, 'unique:users,email'],
            'program_id' => ['required', 'integer', 'exists:programs,id'],
            // Same rules as validatePassword() in the mobile app.
            'password' => ['required', 'confirmed', Password::min(8)->mixedCase()->numbers()->symbols()],
        ];
    }

    public function attributes(): array
    {
        return [
            'program_id' => 'program',
        ];
    }
}
