<x-layout title="Tags">
    <h1 class="mb-4 text-3xl font-bold tracking-tight">Tags</h1>
    <x-admin-nav />

    <p class="mb-4 text-sm text-slate-600">Tags are created when people tag their posts. Rename a tag to fix a typo, or delete one to remove it from every post.</p>

    <div class="card overflow-x-auto p-0">
        <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                    <th scope="col" class="px-4 py-3">Tag</th>
                    <th scope="col" class="px-4 py-3">Posts</th>
                    <th scope="col" class="px-4 py-3"><span class="sr-only">Actions</span></th>
                </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
                @forelse ($tags as $tag)
                    <tr>
                        <td class="px-4 py-3">
                            <form method="POST" action="{{ route('admin.tags.update', $tag) }}" class="flex gap-2">
                                @csrf
                                @method('PATCH')
                                <label for="tag-{{ $tag->id }}" class="sr-only">Name of #{{ $tag->name }}</label>
                                <input id="tag-{{ $tag->id }}" name="name" value="{{ $tag->name }}" maxlength="{{ \App\Models\Tag::NAME_MAX }}" class="form-input max-w-48 py-1">
                                <button type="submit" class="text-xs font-semibold text-brand-600 hover:underline">Rename</button>
                            </form>
                        </td>
                        <td class="px-4 py-3">
                            <a href="{{ route('posts.index', ['tag' => $tag->slug]) }}" class="hover:text-brand-600">{{ $tag->posts_count }}</a>
                        </td>
                        <td class="px-4 py-3 text-right">
                            <form method="POST" action="{{ route('admin.tags.destroy', $tag) }}"
                                onsubmit="return confirm('Delete #{{ $tag->name }} from every post?');">
                                @csrf
                                @method('DELETE')
                                <button type="submit" class="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                            </form>
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="3" class="px-4 py-6 text-center text-slate-500">No tags yet.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>

    @error('name') <p class="form-error mt-3">{{ $message }}</p> @enderror

    <div class="mt-6">{{ $tags->links() }}</div>
</x-layout>
