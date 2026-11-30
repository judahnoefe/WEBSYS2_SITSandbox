<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Only University of Baguio addresses may register: students use the "s.ubaguio.edu"
 * domain and educators use "e.ubaguio.edu". Same pattern as validateEmail() in the mobile app.
 */
class InstitutionalEmail implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! preg_match('/^[^\s@]+@(s|e)\.ubaguio\.edu$/i', trim($value))) {
            $fail('Use your university email (@s.ubaguio.edu for students, @e.ubaguio.edu for educators).');
        }
    }
}
