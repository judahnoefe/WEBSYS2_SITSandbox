<x-layout title="Admin dashboard">
    <h1 class="mb-4 text-3xl font-bold tracking-tight">Admin dashboard</h1>
    <x-admin-nav />

    <dl class="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        @foreach ($stats as $label => $value)
            <div class="card p-4">
                <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ $label }}</dt>
                <dd class="text-2xl font-bold">{{ number_format($value) }}</dd>
            </div>
        @endforeach
    </dl>

    <div class="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="pending-heading">
            <h2 id="pending-heading" class="mb-3 text-lg font-bold">Posts waiting for approval</h2>
            <ul class="space-y-2">
                @forelse ($pendingPosts as $post)
                    <li class="card flex items-center justify-between gap-3 p-4">
                        <div class="min-w-0">
                            <a href="{{ route('posts.show', $post) }}" class="block truncate font-semibold hover:text-brand-600">{{ $post->title }}</a>
                            <p class="text-xs text-slate-500">
                                {{ $post->user->full_name }}{{ $post->is_anonymous ? ' (anonymous)' : '' }} · {{ $post->created_at->diffForHumans() }}
                            </p>
                        </div>
                        <form method="POST" action="{{ route('posts.approve', $post) }}"
                            onsubmit="return confirm('Approve this post?');">
                            @csrf
                            @method('PATCH')
                            <button type="submit" class="btn btn-primary py-1">Approve</button>
                        </form>
                    </li>
                @empty
                    <li class="card text-sm text-slate-500">Nothing waiting. 🎉</li>
                @endforelse
            </ul>
        </section>

        <section aria-labelledby="log-heading">
            <h2 id="log-heading" class="mb-3 text-lg font-bold">Recent moderation activity</h2>
            <ol class="card divide-y divide-slate-100 p-0">
                @forelse ($recentActions as $action)
                    <li class="px-4 py-3 text-sm">
                        <p>{{ $action->description }}</p>
                        <p class="text-xs text-slate-500">
                            {{ $action->admin?->full_name ?? 'Deleted admin' }} · {{ $action->created_at->diffForHumans() }}
                        </p>
                    </li>
                @empty
                    <li class="px-4 py-3 text-sm text-slate-500">No moderation actions yet.</li>
                @endforelse
            </ol>
        </section>
    </div>
</x-layout>
