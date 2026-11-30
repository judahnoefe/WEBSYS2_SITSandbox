<?php

namespace App\Rules;

use App\Models\Post;
use App\Models\Tag;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Validates a comma-separated tag list such as "Enrollment, Exam, #BSIT".
 * At most 5 tags, each up to 30 characters of letters, numbers, spaces or dashes.
 */
class TagList implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $tags = self::parse((string) $value);

        if (count($tags) > Post::TAGS_MAX) {
            $fail('Use at most '.Post::TAGS_MAX.' tags.');

            return;
        }

        foreach ($tags as $tag) {
            if (mb_strlen($tag) > Tag::NAME_MAX) {
                $fail("The tag “{$tag}” is longer than ".Tag::NAME_MAX.' characters.');

                return;
            }

            if (! preg_match('/^[\pL\pN][\pL\pN \-]*$/u', $tag)) {
                $fail("The tag “{$tag}” may only contain letters, numbers, spaces and dashes.");

                return;
            }
        }
    }

    /** "a, #b,, a " → ["a", "b"] (case-insensitive duplicates removed). */
    public static function parse(string $value): array
    {
        return collect(explode(',', $value))
            ->map(fn (string $tag) => trim(preg_replace('/\s+/', ' ', ltrim(trim($tag), '#'))))
            ->filter()
            ->unique(fn (string $tag) => mb_strtolower($tag))
            ->values()
            ->all();
    }
}
