@props(['post', 'userVote' => null])

@php
    $canVote = auth()->check()
        && auth()->user()->hasVerifiedEmail()
        && auth()->id() !== $post->user_id
        && $post->isApproved()
        && ! $post->trashed();
    $net = $post->net_votes;
@endphp

<div class="flex items-center gap-1" aria-label="Votes">
    @if ($canVote)
        <form method="POST" action="{{ route('posts.vote', $post) }}">
            @csrf
            <input type="hidden" name="type" value="upvote">
            <button type="submit" aria-label="Upvote" aria-pressed="{{ $userVote === 'upvote' ? 'true' : 'false' }}"
                class="grid size-8 place-items-center rounded-md hover:bg-slate-100 {{ $userVote === 'upvote' ? 'text-emerald-600' : 'text-slate-400' }}">▲</button>
        </form>
    @else
        <span class="grid size-8 place-items-center text-slate-300" aria-hidden="true">▲</span>
    @endif

    <span class="min-w-6 text-center text-sm font-bold {{ $net > 0 ? 'text-emerald-600' : ($net < 0 ? 'text-red-600' : 'text-slate-600') }}">{{ $net }}</span>

    @if ($canVote)
        <form method="POST" action="{{ route('posts.vote', $post) }}">
            @csrf
            <input type="hidden" name="type" value="downvote">
            <button type="submit" aria-label="Downvote" aria-pressed="{{ $userVote === 'downvote' ? 'true' : 'false' }}"
                class="grid size-8 place-items-center rounded-md hover:bg-slate-100 {{ $userVote === 'downvote' ? 'text-red-600' : 'text-slate-400' }}">▼</button>
        </form>
    @else
        <span class="grid size-8 place-items-center text-slate-300" aria-hidden="true">▼</span>
    @endif
</div>
