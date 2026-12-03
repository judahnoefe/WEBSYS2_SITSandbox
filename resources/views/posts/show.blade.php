<x-layout :title="$post->title">
    @php
        $viewer = auth()->user();
        $canManage = $viewer?->can('manage-post', $post) ?? false;
        $canInteract = $viewer && $viewer->hasVerifiedEmail() && $post->isApproved();
    @endphp

    <a href="{{ route('posts.index') }}" class="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-brand-600">← Back to board</a>

    <article @class(['card mb-8', 'border-brand-600/40' => $post->is_pinned])>
        <header class="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div class="flex items-center gap-3">
                <span class="grid size-10 place-items-center rounded-full bg-brand-50 font-bold text-brand-600" aria-hidden="true">
                    {{ strtoupper(substr($post->author_name, 0, 1)) }}
                </span>
                <div class="leading-tight">
                    <p class="font-semibold">
                        @if ($post->is_anonymous)
                            Anonymous
                            {{-- BR-02: admins can see who wrote an anonymous post. --}}
                            @can('admin')
                                <a href="{{ route('admin.users.show', $post->user) }}" class="text-xs font-normal text-slate-500 underline">(by {{ $post->user->full_name }})</a>
                            @endcan
                        @else
                            <a href="{{ route('users.show', $post->user) }}" class="hover:text-brand-600">{{ $post->author_name }}</a>
                            <span class="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-600">{{ $post->user->role_label }}</span>
                        @endif
                    </p>
                    <p class="text-xs text-slate-500">
                        <time datetime="{{ $post->created_at->toIso8601String() }}">{{ $post->created_at->format('M j, Y · g:i A') }}</time>
                        @if ($post->updated_at->gt($post->created_at->copy()->addMinute()))
                            · edited
                        @endif
                    </p>
                </div>
            </div>

            <div class="flex flex-wrap gap-1">
                @if ($post->is_pinned)
                    <span class="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">📌 Announcement</span>
                @endif
                @unless ($post->isApproved())
                    <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Pending review</span>
                @endunless
            </div>
        </header>

        <h1 class="mb-3 text-2xl font-bold tracking-tight sm:text-3xl">{{ $post->title }}</h1>
        <div class="mb-6 whitespace-pre-line leading-relaxed text-slate-700">{{ $post->content }}</div>

        @if ($post->tags->isNotEmpty())
            <div class="mb-6">
                <h2 class="sr-only">Tags</h2>
                <ul class="flex flex-wrap gap-2">
                    @foreach ($post->tags as $tag)
                        @php $tagger = $taggers->get($tag->pivot->added_by); @endphp
                        <li class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
                            <a href="{{ route('posts.index', ['tag' => $tag->slug]) }}" class="font-semibold text-slate-700 hover:text-brand-600">#{{ $tag->name }}</a>
                            {{-- Pivot data: when the tag was added, and (for the author and admins) by whom. --}}
                            <span class="text-slate-500">
                                · added {{ $tag->pivot->created_at->format('M j') }}
                                @if ($canManage && $tagger)
                                    by {{ $tagger->id === $viewer->id ? 'you' : $tagger->full_name }}
                                @endif
                            </span>
                        </li>
                    @endforeach
                </ul>
            </div>
        @endif

        <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <x-vote-buttons :post="$post" :user-vote="$userVote" />

            <div class="flex flex-wrap gap-2">
                @if (! $post->isApproved())
                    @can('admin')
                        <form method="POST" action="{{ route('posts.approve', $post) }}">
                            @csrf
                            @method('PATCH')
                            <button type="submit" class="btn btn-primary">Approve</button>
                        </form>
                    @endcan
                @endif

                @if ($canManage)
                    <a href="{{ route('posts.edit', $post) }}" class="btn btn-secondary">Edit</a>
                    <form method="POST" action="{{ route('posts.destroy', $post) }}"
                        onsubmit="return confirm('Delete this post? This cannot be undone.');">
                        @csrf
                        @method('DELETE')
                        <button type="submit" class="btn btn-danger">Delete</button>
                    </form>
                @endif
            </div>
        </footer>
    </article>

    {{-- Report (FR-15/16): not on your own post, and only once (BR-04). --}}
    @if ($canInteract && $viewer->id !== $post->user_id)
        <div class="mb-8">
            @if ($hasReported)
                <p class="text-sm text-slate-500">🚩 You reported this post. An admin will review it.</p>
            @else
                <details class="card p-4" @if ($errors->has('reason') || $errors->has('details')) open @endif>
                    <summary class="cursor-pointer text-sm font-semibold text-red-700">🚩 Report this post</summary>
                    <form method="POST" action="{{ route('posts.reports.store', $post) }}" class="mt-4 space-y-3" novalidate>
                        @csrf
                        <fieldset>
                            <legend class="form-label">Why are you reporting it?</legend>
                            <div class="grid gap-1.5 sm:grid-cols-2">
                                @foreach (\App\Models\Report::REASONS as $reason)
                                    <label class="flex items-center gap-2 text-sm">
                                        <input type="radio" name="reason" value="{{ $reason }}" @checked(old('reason') === $reason) class="size-4">
                                        {{ $reason }}
                                    </label>
                                @endforeach
                            </div>
                            @error('reason') <p class="form-error">{{ $message }}</p> @enderror
                        </fieldset>
                        <div>
                            <label for="details" class="form-label">Details <span class="font-normal text-slate-500">(required for “Other”)</span></label>
                            <textarea id="details" name="details" rows="2" maxlength="500" class="form-input">{{ old('details') }}</textarea>
                            @error('details') <p class="form-error">{{ $message }}</p> @enderror
                        </div>
                        <button type="submit" class="btn btn-danger">Submit report</button>
                    </form>
                </details>
            @endif
        </div>
    @endif

    <section id="comments" aria-labelledby="comments-heading">
        <h2 id="comments-heading" class="mb-4 text-xl font-bold">
            {{ $post->comments->count() }} {{ Str::plural('comment', $post->comments->count()) }}
        </h2>

        @auth
            @if ($canInteract)
                <form method="POST" action="{{ route('posts.comments.store', $post) }}" class="card mb-6 space-y-3" novalidate>
                    @csrf
                    <label for="comment-content" class="form-label">Add a comment</label>
                    <textarea id="comment-content" name="content" rows="3" maxlength="{{ \App\Models\Comment::CONTENT_MAX }}" required class="form-input">{{ old('comment_id') ? '' : old('content') }}</textarea>
                    @if (! old('comment_id'))
                        @error('content') <p class="form-error">{{ $message }}</p> @enderror
                    @endif
                    <div class="flex justify-end">
                        <button type="submit" class="btn btn-primary">Comment</button>
                    </div>
                </form>
            @elseif (! $viewer->hasVerifiedEmail())
                <p class="card mb-6 text-sm text-slate-600">
                    <a href="{{ route('verification.notice') }}" class="font-semibold text-brand-600 hover:underline">Verify your email</a> to join the discussion.
                </p>
            @endif
        @else
            <p class="card mb-6 text-sm text-slate-600">
                <a href="{{ route('login') }}" class="font-semibold text-brand-600 hover:underline">Log in</a> to join the discussion.
            </p>
        @endauth

        <ul class="space-y-3">
            @forelse ($post->comments as $comment)
                @php $isOwnComment = $viewer?->id === $comment->user_id; @endphp
                <li id="comment-{{ $comment->id }}" class="card scroll-mt-4 p-4">
                    <div class="mb-1 flex items-center justify-between gap-3">
                        <p class="text-sm">
                            <a href="{{ route('users.show', $comment->user) }}" class="font-semibold hover:text-brand-600">{{ $comment->user->full_name }}</a>
                            <span class="text-xs text-slate-500">
                                · {{ $comment->created_at->diffForHumans() }}
                                @if ($comment->updated_at->gt($comment->created_at)) · edited @endif
                            </span>
                        </p>

                        @can('delete-comment', $comment)
                            <form method="POST" action="{{ route('comments.destroy', $comment) }}"
                                onsubmit="return confirm('Delete this comment?');">
                                @csrf
                                @method('DELETE')
                                <button type="submit" class="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                            </form>
                        @endcan
                    </div>
                    <p class="whitespace-pre-line text-sm text-slate-700">{{ $comment->content }}</p>

                    {{-- FR-13: authors can edit their own comments. --}}
                    @if ($isOwnComment && $viewer->hasVerifiedEmail())
                        <details class="mt-2" @if (old('comment_id') == $comment->id) open @endif>
                            <summary class="cursor-pointer text-xs font-semibold text-brand-600">Edit</summary>
                            <form method="POST" action="{{ route('comments.update', $comment) }}" class="mt-2 space-y-2" novalidate>
                                @csrf
                                @method('PUT')
                                <input type="hidden" name="comment_id" value="{{ $comment->id }}">
                                <label for="edit-comment-{{ $comment->id }}" class="sr-only">Edit comment</label>
                                <textarea id="edit-comment-{{ $comment->id }}" name="content" rows="3" maxlength="{{ \App\Models\Comment::CONTENT_MAX }}" class="form-input">{{ old('comment_id') == $comment->id ? old('content') : $comment->content }}</textarea>
                                @if (old('comment_id') == $comment->id)
                                    @error('content') <p class="form-error">{{ $message }}</p> @enderror
                                @endif
                                <button type="submit" class="btn btn-secondary py-1">Save</button>
                            </form>
                        </details>
                    @endif
                </li>
            @empty
                <li class="text-sm text-slate-500">No comments yet.</li>
            @endforelse
        </ul>
    </section>
</x-layout>
