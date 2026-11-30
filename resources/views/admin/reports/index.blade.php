<x-layout title="Reports">
    <h1 class="mb-4 text-3xl font-bold tracking-tight">Reports</h1>
    <x-admin-nav />

    <nav class="mb-4 flex w-fit flex-wrap gap-1 text-sm font-semibold" aria-label="Filter reports">
        @foreach (['pending' => 'Open', 'resolved' => 'Resolved', 'dismissed' => 'Dismissed', 'all' => 'All'] as $key => $label)
            <a href="{{ route('admin.reports.index', ['status' => $key]) }}"
                @class(['rounded-full px-3 py-1 ring-1', 'bg-brand-600 text-white ring-brand-600' => $status === $key, 'bg-white text-slate-600 ring-slate-200 hover:text-brand-600' => $status !== $key])
                @if ($status === $key) aria-current="page" @endif>{{ $label }}</a>
        @endforeach
    </nav>

    <ul class="space-y-3">
        @forelse ($reports as $report)
            <li class="card">
                <div class="mb-2 flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <p class="text-sm font-bold text-red-700">{{ $report->reason }}</p>
                        <p class="text-xs text-slate-500">
                            Reported by {{ $report->reporter->full_name }} · {{ $report->created_at->diffForHumans() }}
                        </p>
                    </div>
                    <span @class([
                        'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        'bg-amber-100 text-amber-800' => $report->status === 'pending',
                        'bg-emerald-100 text-emerald-800' => $report->status === 'resolved',
                        'bg-slate-100 text-slate-700' => $report->status === 'dismissed',
                    ])>{{ $report->status === 'pending' ? 'Open' : ucfirst($report->status) }}</span>
                </div>

                @if ($report->details)
                    <p class="mb-3 text-sm text-slate-700">“{{ $report->details }}”</p>
                @endif

                <div class="mb-3 rounded-lg bg-slate-50 p-3 text-sm">
                    <p class="font-semibold">
                        @if ($report->post->trashed())
                            {{ $report->post->title }} <span class="text-xs font-normal text-red-700">(deleted)</span>
                        @else
                            <a href="{{ route('posts.show', $report->post) }}" class="hover:text-brand-600">{{ $report->post->title }}</a>
                        @endif
                    </p>
                    <p class="text-xs text-slate-500">
                        by <a href="{{ route('admin.users.show', $report->post->user) }}" class="underline">{{ $report->post->user->full_name }}</a>
                        {{ $report->post->is_anonymous ? '(posted anonymously)' : '' }}
                    </p>
                    <p class="mt-1 line-clamp-2 text-slate-600">{{ $report->post->content }}</p>
                </div>

                @if ($report->status === 'pending')
                    <div class="flex flex-wrap gap-2">
                        <form method="POST" action="{{ route('admin.reports.update', $report) }}">
                            @csrf
                            @method('PATCH')
                            <input type="hidden" name="action" value="dismiss">
                            <button type="submit" class="btn btn-secondary py-1">Dismiss</button>
                        </form>
                        <form method="POST" action="{{ route('admin.reports.update', $report) }}"
                            onsubmit="return confirm('Remove this post? Every open report on it will be resolved.');">
                            @csrf
                            @method('PATCH')
                            <input type="hidden" name="action" value="remove_post">
                            <button type="submit" class="btn btn-danger py-1">Remove post</button>
                        </form>
                    </div>
                @else
                    <p class="text-xs text-slate-500">
                        {{ ucfirst($report->status) }} by {{ $report->handler?->full_name ?? 'an admin' }} · {{ $report->handled_at?->diffForHumans() }}
                    </p>
                @endif
            </li>
        @empty
            <li class="card text-sm text-slate-500">No reports here.</li>
        @endforelse
    </ul>

    <div class="mt-6">{{ $reports->links() }}</div>
</x-layout>
