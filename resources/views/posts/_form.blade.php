{{-- Shared by posts.create and posts.edit. Expects $post (new or existing) and $tagInput. --}}
@php
    // When an admin edits someone else's post, the anonymous option follows the original author.
    $author = $post->exists ? $post->user : auth()->user();
@endphp

@csrf

<div>
    <label for="title" class="form-label">Title</label>
    <input id="title" name="title" type="text" value="{{ old('title', $post->title) }}"
        maxlength="{{ \App\Models\Post::TITLE_MAX }}" required class="form-input">
    @error('title') <p class="form-error">{{ $message }}</p> @enderror
</div>

<div>
    <label for="content" class="form-label">Content</label>
    <textarea id="content" name="content" rows="8" maxlength="{{ \App\Models\Post::CONTENT_MAX }}" required
        aria-describedby="content-help" class="form-input">{{ old('content', $post->content) }}</textarea>
    <p id="content-help" class="mt-1 text-xs text-slate-500">Up to {{ number_format(\App\Models\Post::CONTENT_MAX) }} characters.</p>
    @error('content') <p class="form-error">{{ $message }}</p> @enderror
</div>

<div>
    <label for="tags" class="form-label">Tags <span class="font-normal text-slate-500">(optional)</span></label>
    <input id="tags" name="tags" type="text" value="{{ old('tags', $tagInput) }}" maxlength="200"
        placeholder="Enrollment, Exam, BSIT" aria-describedby="tags-help" class="form-input">
    <p id="tags-help" class="mt-1 text-xs text-slate-500">Separate tags with commas. Up to {{ \App\Models\Post::TAGS_MAX }} tags.</p>
    @error('tags') <p class="form-error">{{ $message }}</p> @enderror
</div>

@if ($author->isStudent())
    <label class="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <input type="checkbox" name="is_anonymous" value="1" @checked(old('is_anonymous', $post->is_anonymous))
            class="mt-0.5 size-4 rounded border-slate-300">
        <span class="text-sm">
            <span class="font-semibold">Post anonymously</span>
            <span class="block text-slate-500">Other users will see “Anonymous” instead of your name. Admins can still see who wrote it.</span>
        </span>
    </label>
    @error('is_anonymous') <p class="form-error">{{ $message }}</p> @enderror
@endif

@if (auth()->user()->canPublishAnnouncements())
    <label class="flex items-start gap-3 rounded-lg border border-brand-100 bg-brand-50 p-3">
        <input type="checkbox" name="is_pinned" value="1" @checked(old('is_pinned', $post->is_pinned))
            class="mt-0.5 size-4 rounded border-slate-300">
        <span class="text-sm">
            <span class="font-semibold">Pin as an announcement</span>
            <span class="block text-slate-500">Pinned posts stay at the top of the board, and everyone gets a notification.</span>
        </span>
    </label>
    @error('is_pinned') <p class="form-error">{{ $message }}</p> @enderror
@endif
