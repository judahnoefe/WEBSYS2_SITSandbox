<?php

namespace App\Http\Requests;

use App\Models\Post;
use App\Models\User;
use App\Rules\TagList;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePostRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // the auth middleware already guarantees a logged-in user
    }

    /** An unchecked checkbox sends nothing, so default the booleans to false. */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'is_anonymous' => $this->boolean('is_anonymous'),
            'is_pinned' => $this->boolean('is_pinned'),
        ]);
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:'.Post::TITLE_MAX],
            'content' => ['required', 'string', 'max:'.Post::CONTENT_MAX],
            'tags' => ['nullable', 'string', 'max:200', new TagList],
            // Conditional rules: anonymous posting is for students only (site policy §4),
            // and only educators and admins may pin a post as an announcement (FR-24).
            'is_anonymous' => ['boolean', Rule::when(! $this->author()->isStudent(), ['declined'])],
            'is_pinned' => ['boolean', Rule::when(! $this->user()->canPublishAnnouncements(), ['declined'])],
        ];
    }

    public function messages(): array
    {
        return [
            'is_anonymous.declined' => 'Only students can post anonymously.',
            'is_pinned.declined' => 'Only educators and admins can pin announcements.',
        ];
    }

    /** Whose post this is. For a new post, that is the logged-in user. */
    protected function author(): User
    {
        return $this->user();
    }

    /** The tag names typed in the form, cleaned up. */
    public function tagNames(): array
    {
        return TagList::parse((string) $this->validated('tags'));
    }
}
