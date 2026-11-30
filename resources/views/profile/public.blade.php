<x-layout :title="$user->full_name">
    <section class="card mb-6 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-4">
            <span class="grid size-14 place-items-center rounded-full bg-brand-600 text-xl font-bold text-white" aria-hidden="true">
                {{ strtoupper(substr($user->first_name, 0, 1).substr($user->last_name, 0, 1)) }}
            </span>
            <div>
                <h1 class="text-2xl font-bold tracking-tight">{{ $user->full_name }}</h1>
                <p class="text-sm text-slate-600">
                    {{ $user->role_label }} ·
                    <a href="{{ route('programs.show', $user->program) }}" class="hover:text-brand-600">{{ $user->program->code }}</a>
                </p>
                <p class="text-xs text-slate-500">Member since {{ $user->created_at->format('F Y') }}</p>
            </div>
        </div>

        @if (auth()->user()?->isAdmin())
            <a href="{{ route('admin.users.show', $user) }}" class="btn btn-secondary">Manage user</a>
        @endif
    </section>

    <h2 class="mb-4 text-xl font-bold">Posts</h2>

    <div class="grid gap-4">
        @forelse ($posts as $post)
            <x-post-card :post="$post" />
        @empty
            <p class="card text-sm text-slate-500">No public posts yet.</p>
        @endforelse
    </div>

    <div class="mt-6">{{ $posts->links() }}</div>
</x-layout>
