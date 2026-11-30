<x-layout :title="$user->full_name">
    <h1 class="mb-4 text-3xl font-bold tracking-tight">Manage user</h1>
    <x-admin-nav />

    <div class="grid gap-6 lg:grid-cols-3">
        <section class="card lg:col-span-2">
            <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 class="text-xl font-bold">{{ $user->full_name }}</h2>
                    <p class="text-sm text-slate-600">{{ $user->email }}</p>
                </div>
                <x-user-status :user="$user" />
            </div>

            <dl class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                <div><dt class="text-xs text-slate-500">Role</dt><dd class="font-semibold">{{ $user->role_label }}</dd></div>
                <div><dt class="text-xs text-slate-500">Program</dt><dd class="font-semibold">{{ $user->program->code }}</dd></div>
                <div><dt class="text-xs text-slate-500">Email verified</dt><dd class="font-semibold">{{ $user->hasVerifiedEmail() ? 'Yes' : 'No' }}</dd></div>
                <div><dt class="text-xs text-slate-500">Posts</dt><dd class="font-semibold">{{ $user->posts_count }}</dd></div>
                <div><dt class="text-xs text-slate-500">Comments</dt><dd class="font-semibold">{{ $user->comments_count }}</dd></div>
                <div><dt class="text-xs text-slate-500">Reports filed</dt><dd class="font-semibold">{{ $user->reports_count }}</dd></div>
                <div><dt class="text-xs text-slate-500">Joined</dt><dd class="font-semibold">{{ $user->created_at->format('M j, Y') }}</dd></div>
            </dl>

            @if ($user->status_reason)
                <p class="mt-4 rounded-lg bg-slate-50 p-3 text-sm"><span class="font-semibold">Reason:</span> {{ $user->status_reason }}</p>
            @endif

            <h3 class="mb-2 mt-6 font-bold">Recent posts <span class="text-xs font-normal text-slate-500">(including anonymous and deleted)</span></h3>
            <ul class="divide-y divide-slate-100 text-sm">
                @forelse ($recentPosts as $post)
                    <li class="flex justify-between gap-3 py-2">
                        @if ($post->trashed())
                            <span class="truncate text-slate-500 line-through">{{ $post->title }}</span>
                        @else
                            <a href="{{ route('posts.show', $post) }}" class="truncate hover:text-brand-600">{{ $post->title }}</a>
                        @endif
                        <span class="shrink-0 text-xs text-slate-500">
                            {{ $post->is_anonymous ? 'Anonymous · ' : '' }}{{ $post->approval_status }} · {{ $post->created_at->format('M j') }}
                        </span>
                    </li>
                @empty
                    <li class="py-2 text-slate-500">No posts.</li>
                @endforelse
            </ul>
        </section>

        <section class="card h-fit space-y-4" aria-labelledby="actions-heading">
            <h2 id="actions-heading" class="font-bold">Account actions</h2>

            @if ($user->isAdmin())
                <p class="text-sm text-slate-500">Admin accounts cannot be suspended or banned here.</p>
            @else
                @if ($user->status !== 'verified')
                    <form method="POST" action="{{ route('admin.users.update', $user) }}">
                        @csrf
                        @method('PATCH')
                        <input type="hidden" name="action" value="reinstate">
                        <button type="submit" class="btn btn-primary w-full">Reinstate account</button>
                    </form>
                @endif

                <form method="POST" action="{{ route('admin.users.update', $user) }}" class="space-y-3 border-t border-slate-100 pt-4" novalidate>
                    @csrf
                    @method('PATCH')
                    <fieldset>
                        <legend class="form-label">Action</legend>
                        <label class="mr-4 inline-flex items-center gap-2 text-sm">
                            <input type="radio" name="action" value="suspend" @checked(old('action', 'suspend') === 'suspend') class="size-4"> Suspend
                        </label>
                        <label class="inline-flex items-center gap-2 text-sm">
                            <input type="radio" name="action" value="ban" @checked(old('action') === 'ban') class="size-4"> Ban
                        </label>
                        @error('action') <p class="form-error">{{ $message }}</p> @enderror
                    </fieldset>

                    <div>
                        <label for="days" class="form-label">Suspension length</label>
                        <select id="days" name="days" class="form-input">
                            @foreach ($suspendOptions as $days)
                                <option value="{{ $days }}" @selected(old('days', 7) == $days)>{{ $days }} {{ Str::plural('day', $days) }}</option>
                            @endforeach
                        </select>
                        <p class="mt-1 text-xs text-slate-500">Ignored when banning.</p>
                        @error('days') <p class="form-error">{{ $message }}</p> @enderror
                    </div>

                    <div>
                        <label for="reason" class="form-label">Reason</label>
                        <textarea id="reason" name="reason" rows="3" maxlength="300" required class="form-input">{{ old('reason') }}</textarea>
                        @error('reason') <p class="form-error">{{ $message }}</p> @enderror
                    </div>

                    <button type="submit" class="btn btn-danger w-full"
                        onclick="return confirm('Apply this action to {{ $user->full_name }}?');">Apply</button>
                </form>
            @endif
        </section>
    </div>
</x-layout>
