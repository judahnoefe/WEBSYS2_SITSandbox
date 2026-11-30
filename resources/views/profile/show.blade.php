<x-layout title="My profile">
    <section class="card mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-4">
            <span class="grid size-14 place-items-center rounded-full bg-brand-600 text-xl font-bold text-white" aria-hidden="true">
                {{ strtoupper(substr($user->first_name, 0, 1).substr($user->last_name, 0, 1)) }}
            </span>
            <div>
                <h1 class="text-2xl font-bold tracking-tight">{{ $user->full_name }}</h1>
                <p class="text-sm text-slate-600">
                    {{ $user->role_label }} · {{ $user->program->code }} · {{ $user->email }}
                    @unless ($user->hasVerifiedEmail())
                        <span class="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">Unverified</span>
                    @endunless
                </p>
                <p class="text-xs text-slate-500">Member since {{ $user->created_at->format('F Y') }}</p>
            </div>
        </div>
        <a href="{{ route('profile.edit') }}" class="btn btn-secondary self-start sm:self-auto">Edit profile</a>
    </section>

    <dl class="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        @foreach ($stats as $label => $value)
            <div class="card p-4">
                <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ $label }}</dt>
                <dd class="text-2xl font-bold">{{ number_format($value) }}</dd>
            </div>
        @endforeach
    </dl>

    <h2 class="mb-4 text-xl font-bold">My posts</h2>
    <p class="-mt-3 mb-4 text-xs text-slate-500">Includes your anonymous and pending posts. Only you can see this list.</p>

    <div class="grid gap-4">
        @forelse ($posts as $post)
            <x-post-card :post="$post" />
        @empty
            <p class="card text-sm text-slate-500">
                You haven't posted yet. <a href="{{ route('posts.create') }}" class="font-semibold text-brand-600 hover:underline">Write your first post</a>.
            </p>
        @endforelse
    </div>

    <div class="mt-6">{{ $posts->links() }}</div>
</x-layout>
