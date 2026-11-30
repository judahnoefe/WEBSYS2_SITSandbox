<x-layout title="New post">
    <div class="mx-auto max-w-2xl">
        <h1 class="mb-1 text-3xl font-bold tracking-tight">Create a post</h1>
        <p class="mb-6 text-sm text-slate-600">
            @if (auth()->user()->isStudent())
                Student posts are reviewed by an admin before they appear on the board.
            @else
                Your post will be published to the board right away.
            @endif
        </p>

        <form method="POST" action="{{ route('posts.store') }}" class="card space-y-4" novalidate>
            @include('posts._form')

            <div class="flex justify-end gap-2">
                <a href="{{ route('posts.index') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">Publish</button>
            </div>
        </form>
    </div>
</x-layout>
