<x-layout title="Notifications">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-3xl font-bold tracking-tight">Notifications</h1>

        <form method="POST" action="{{ route('notifications.read-all') }}">
            @csrf
            <button type="submit" class="btn btn-secondary">Mark all as read</button>
        </form>
    </div>

    <nav class="mb-4 flex w-fit gap-1 rounded-lg bg-slate-100 p-1 text-sm font-semibold" aria-label="Filter notifications">
        @foreach (['all' => 'All', 'unread' => 'Unread'] as $key => $label)
            <a href="{{ route('notifications.index', $key === 'all' ? [] : ['filter' => $key]) }}"
                @class(['rounded-md px-3 py-1', 'bg-white shadow-sm' => $filter === $key, 'text-slate-500 hover:text-ink' => $filter !== $key])
                @if ($filter === $key) aria-current="page" @endif>{{ $label }}</a>
        @endforeach
    </nav>

    <ul class="space-y-2">
        @forelse ($notifications as $notification)
            <li @class([
                'card flex items-start justify-between gap-3 p-4',
                'border-brand-100 bg-brand-50/50' => is_null($notification->read_at),
            ])>
                <a href="{{ route('notifications.show', $notification->id) }}" class="flex-1">
                    <p @class(['text-sm', 'font-semibold' => is_null($notification->read_at)])>
                        @if (is_null($notification->read_at))
                            <span class="mr-1 inline-block size-2 rounded-full bg-brand-600" aria-hidden="true"></span>
                            <span class="sr-only">Unread:</span>
                        @endif
                        {{ $notification->data['message'] }}
                    </p>
                    <p class="text-xs text-slate-500">{{ $notification->created_at->diffForHumans() }}</p>
                </a>

                <form method="POST" action="{{ route('notifications.destroy', $notification->id) }}">
                    @csrf
                    @method('DELETE')
                    <button type="submit" class="text-xs font-semibold text-slate-400 hover:text-red-600" aria-label="Remove notification">✕</button>
                </form>
            </li>
        @empty
            <li class="card text-sm text-slate-500">You're all caught up.</li>
        @endforelse
    </ul>

    <div class="mt-6">{{ $notifications->links() }}</div>
</x-layout>
