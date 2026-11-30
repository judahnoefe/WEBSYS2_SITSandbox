<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Admin action on a user account: suspend for a number of days, ban, or reinstate.
 */
class UpdateUserStatusRequest extends FormRequest
{
    public const SUSPEND_DAYS = [1, 3, 7, 14, 30];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'action' => ['required', Rule::in(['suspend', 'ban', 'reinstate'])],
            'days' => ['exclude_unless:action,suspend', 'required', 'integer', Rule::in(self::SUSPEND_DAYS)],
            'reason' => ['exclude_if:action,reinstate', 'required', 'string', 'max:300'],
        ];
    }
}
