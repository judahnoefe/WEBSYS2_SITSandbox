<x-layout title="Edit post">
    <div class="mx-auto max-w-2xl">
        <h1 class="mb-6 text-3xl font-bold tracking-tight">Edit post</h1>

        <form method="POST" action="{{ route('posts.update', $post) }}" class="card space-y-4" novalidate>
            @method('PUT')
            @include('posts._form')

            <div class="flex justify-end gap-2">
                <a href="{{ route('posts.show', $post) }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">Save changes</button>
            </div>
        </form>
    </div>
</x-layout>
