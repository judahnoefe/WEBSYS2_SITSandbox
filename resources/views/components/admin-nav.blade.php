{{-- Tabs shared by every admin page. --}}
@php
    $tabs = [
        'admin.dashboard' => 'Dashboard',
        'admin.reports.index' => 'Reports',
        'admin.users.index' => 'Users',
        'admin.tags.index' => 'Tags',
        'programs.index' => 'Programs',
    ];
@endphp

<nav class="mb-6 flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 text-sm font-semibold" aria-label="Admin sections">
    @foreach ($tabs as $route => $label)
        @php $active = request()->routeIs(str_replace('.index', '.*', $route)); @endphp
        <a href="{{ route($route) }}"
            @class(['rounded-md px-3 py-1', 'bg-white shadow-sm' => $active, 'text-slate-500 hover:text-ink' => ! $active])
            @if ($active) aria-current="page" @endif>{{ $label }}</a>
    @endforeach
</nav>
