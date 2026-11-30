<x-layout title="Public board">
    <section class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
            <p class="mb-1 text-xs font-extrabold uppercase tracking-widest text-brand-600">University of Baguio · SIT</p>
            <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">The public board</h1>
            <p class="mt-2 max-w-xl text-sm text-slate-600">
                Questions, feedback and updates from across the School of Information Technology.
            </p>
        </div>

        <form method="GET" action="{{ route('posts.index') }}" class="flex w-full gap-2 sm:w-auto" role="search">
            @if ($activeTag)
                <input type="hidden" name="tag" value="{{ $activeTag->slug }}">
            @endif
            <input type="hidden" name="sort" value="{{ $sort }}">
            <label for="q" class="sr-only">Search posts</label>
            <input id="q" name="q" type="search" value="{{ $search }}" placeholder="Search posts…" class="form-input sm:w-64">
            <button type="submit" class="btn btn-secondary">Search</button>
        </form>
    </section>

    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav class="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm font-semibold" aria-label="Sort posts">
            @foreach (['new' => 'Newest', 'top' => 'Top voted'] as $key => $label)
                <a href="{{ route('posts.index', array_filter(['sort' => $key, 'q' => $search ?: null, 'tag' => $activeTag?->slug])) }}"
                    @class(['rounded-md px-3 py-1', 'bg-white text-ink shadow-sm' => $sort === $key, 'text-slate-500 hover:text-ink' => $sort !== $key])
                    @if ($sort === $key) aria-current="page" @endif>{{ $label }}</a>
            @endforeach
        </nav>

        @if ($popularTags->isNotEmpty())
            <ul class="flex flex-wrap gap-1.5" aria-label="Popular tags">
                @foreach ($popularTags as $tag)
                    <li>
                        <a href="{{ route('posts.index', array_filter(['tag' => $tag->slug, 'sort' => $sort])) }}"
                            @class([
                                'rounded-md px-2 py-0.5 text-xs font-semibold',
                                'bg-brand-600 text-white' => $activeTag?->is($tag),
                                'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-brand-600' => ! $activeTag?->is($tag),
                            ])>#{{ $tag->name }}</a>
                    </li>
                @endforeach
            </ul>
        @endif
    </div>

    @if ($search !== '' || $activeTag)
        <p class="mb-4 text-sm text-slate-600">
            {{ $posts->total() }} {{ Str::plural('result', $posts->total()) }}
            @if ($search !== '') for “{{ $search }}” @endif
            @if ($activeTag) tagged <strong>#{{ $activeTag->name }}</strong> @endif
            · <a href="{{ route('posts.index', ['sort' => $sort]) }}" class="font-semibold text-brand-600 hover:underline">Clear filters</a>
        </p>
    @endif

    <div class="grid gap-4">
        @forelse ($posts as $post)
            <x-post-card :post="$post" :user-vote="$userVotes->get($post->id)" />
        @empty
            <div class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div class="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-brand-50 text-2xl text-brand-600" aria-hidden="true">+</div>
                <h2 class="mb-1 text-lg font-bold">No posts found</h2>
                <p class="text-sm text-slate-600">
                    @auth
                        Try another search, or <a href="{{ route('posts.create') }}" class="font-semibold text-brand-600 hover:underline">start a discussion</a>.
                    @else
                        <a href="{{ route('login') }}" class="font-semibold text-brand-600 hover:underline">Log in</a> to start a discussion.
                    @endauth
                </p>
            </div>
        @endforelse
    </div>

    <div class="mt-6">
        {{ $posts->links() }}
    </div>
</x-layout>
