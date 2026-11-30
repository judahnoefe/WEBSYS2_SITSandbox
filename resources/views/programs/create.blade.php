<x-layout title="New program">
    <div class="mx-auto max-w-lg">
        <h1 class="mb-6 text-3xl font-bold tracking-tight">New program</h1>

        <form method="POST" action="{{ route('programs.store') }}" class="card space-y-4" novalidate>
            @include('programs._form')

            <div class="flex justify-end gap-2">
                <a href="{{ route('programs.index') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">Create program</button>
            </div>
        </form>
    </div>
</x-layout>
