<x-layout title="Programs">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
            <h1 class="mb-1 text-3xl font-bold tracking-tight">Programs</h1>
            <p class="text-sm text-slate-600">Browse the board by the author's program.</p>
        </div>

        @if (auth()->user()?->isAdmin())
            <a href="{{ route('programs.create') }}" class="btn btn-primary">New program</a>
        @endif
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
        @forelse ($programs as $program)
            <article class="card flex flex-col transition hover:border-brand-100 hover:shadow-md">
                <p class="text-xs font-extrabold uppercase tracking-widest text-brand-600">{{ $program->code }}</p>
                <h2 class="mb-3 font-bold">
                    <a href="{{ route('programs.show', $program) }}" class="hover:text-brand-600">{{ $program->name }}</a>
                </h2>
                <p class="text-sm text-slate-600">
                    {{ $program->users_count }} {{ Str::plural('member', $program->users_count) }}
                    · {{ $program->posts_count }} {{ Str::plural('post', $program->posts_count) }}
                </p>

                @if (auth()->user()?->isAdmin())
                    <div class="mt-4 flex gap-3 border-t border-slate-100 pt-3 text-sm font-semibold">
                        <a href="{{ route('programs.edit', $program) }}" class="text-brand-600 hover:underline">Edit</a>
                        <form method="POST" action="{{ route('programs.destroy', $program) }}"
                            onsubmit="return confirm('Delete {{ $program->code }}?');">
                            @csrf
                            @method('DELETE')
                            <button type="submit" class="text-red-600 hover:underline">Delete</button>
                        </form>
                    </div>
                @endif
            </article>
        @empty
            <p class="text-sm text-slate-500">No programs have been added yet.</p>
        @endforelse
    </div>
</x-layout>
