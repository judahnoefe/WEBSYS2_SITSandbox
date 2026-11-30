<x-layout :title="$program->code">
    <a href="{{ route('programs.index') }}" class="mb-4 inline-block text-sm font-semibold text-slate-500 hover:text-brand-600">← All programs</a>

    <p class="text-xs font-extrabold uppercase tracking-widest text-brand-600">{{ $program->code }}</p>
    <h1 class="mb-1 text-3xl font-bold tracking-tight">{{ $program->name }}</h1>
    <p class="mb-6 text-sm text-slate-600">Posts written by members of this program.</p>

    <div class="grid gap-4">
        @forelse ($posts as $post)
            <x-post-card :post="$post" />
        @empty
            <p class="card text-sm text-slate-500">No posts from this program yet.</p>
        @endforelse
    </div>

    <div class="mt-6">
        {{ $posts->links() }}
    </div>
</x-layout>
