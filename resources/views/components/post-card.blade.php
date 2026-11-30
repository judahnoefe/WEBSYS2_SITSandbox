@props(['post', 'userVote' => null])

<article @class([
    'card transition hover:shadow-md',
    'border-brand-600/40 bg-brand-50/40' => $post->is_pinned,
    'hover:border-brand-100' => ! $post->is_pinned,
])>
    <header class="mb-3 flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-600" aria-hidden="true">
                {{ strtoupper(substr($post->author_name, 0, 1)) }}
            </span>
            <div class="leading-tight">
                <p class="text-sm font-semibold">
                    @if ($post->is_anonymous)
                        Anonymous
                    @else
                        <a href="{{ route('users.show', $post->user) }}" class="hover:text-brand-600">{{ $post->author_name }}</a>
                        @unless ($post->user->isStudent())
                            <span class="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-600">{{ $post->user->role_label }}</span>
                        @endunless
                    @endif
                </p>
                <p class="text-xs text-slate-500">
                    <time datetime="{{ $post->created_at->toIso8601String() }}">{{ $post->created_at->diffForHumans() }}</time>
                </p>
            </div>
        </div>

        <div class="flex shrink-0 flex-wrap justify-end gap-1 whitespace-nowrap">
            @if ($post->is_pinned)
                <span class="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">📌 Announcement</span>
            @endif
            @unless ($post->isApproved())
                <span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Pending review</span>
            @endunless
            @if ($post->trashed())
                <span class="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">Deleted</span>
            @endif
        </div>
    </header>

    <h3 class="mb-1 text-lg font-bold tracking-tight">
        <a href="{{ route('posts.show', $post) }}" class="hover:text-brand-600">{{ $post->title }}</a>
    </h3>
    <p class="mb-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{{ $post->content }}</p>

    @if ($post->tags->isNotEmpty())
        <ul class="mb-3 flex flex-wrap gap-1.5" aria-label="Tags">
            @foreach ($post->tags as $tag)
                <li>
                    <a href="{{ route('posts.index', ['tag' => $tag->slug]) }}"
                        class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 hover:bg-brand-50 hover:text-brand-600">#{{ $tag->name }}</a>
                </li>
            @endforeach
        </ul>
    @endif

    <footer class="flex items-center justify-between">
        <x-vote-buttons :post="$post" :user-vote="$userVote" />

        <a href="{{ route('posts.show', $post) }}#comments" class="text-sm text-slate-500 hover:text-brand-600">
            💬 {{ $post->comments_count }} {{ Str::plural('comment', $post->comments_count) }}
        </a>
    </footer>
</article>
