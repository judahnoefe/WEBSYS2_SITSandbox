<x-layout title="Users">
    <h1 class="mb-4 text-3xl font-bold tracking-tight">Users</h1>
    <x-admin-nav />

    <form method="GET" action="{{ route('admin.users.index') }}" class="mb-4 flex flex-wrap gap-2" role="search">
        <label for="q" class="sr-only">Search users</label>
        <input id="q" name="q" type="search" value="{{ $search }}" placeholder="Name or email…" class="form-input w-auto flex-1 sm:max-w-xs">
        <label for="status" class="sr-only">Status</label>
        <select id="status" name="status" class="form-input w-auto">
            <option value="">All statuses</option>
            @foreach (['verified' => 'Active', 'suspended' => 'Suspended', 'banned' => 'Banned'] as $value => $label)
                <option value="{{ $value }}" @selected($status === $value)>{{ $label }}</option>
            @endforeach
        </select>
        <button type="submit" class="btn btn-secondary">Search</button>
    </form>

    <div class="card overflow-x-auto p-0">
        <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                    <th scope="col" class="px-4 py-3">Name</th>
                    <th scope="col" class="px-4 py-3">Role</th>
                    <th scope="col" class="hidden px-4 py-3 sm:table-cell">Program</th>
                    <th scope="col" class="hidden px-4 py-3 sm:table-cell">Posts</th>
                    <th scope="col" class="px-4 py-3">Status</th>
                </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
                @forelse ($users as $user)
                    <tr>
                        <td class="px-4 py-3">
                            <a href="{{ route('admin.users.show', $user) }}" class="font-semibold hover:text-brand-600">{{ $user->full_name }}</a>
                            <span class="block text-xs text-slate-500">{{ $user->email }}</span>
                        </td>
                        <td class="px-4 py-3">{{ $user->role_label }}</td>
                        <td class="hidden px-4 py-3 sm:table-cell">{{ $user->program->code }}</td>
                        <td class="hidden px-4 py-3 sm:table-cell">{{ $user->posts_count }}</td>
                        <td class="px-4 py-3"><x-user-status :user="$user" /></td>
                    </tr>
                @empty
                    <tr><td colspan="5" class="px-4 py-6 text-center text-slate-500">No users match.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>

    <div class="mt-6">{{ $users->links() }}</div>
</x-layout>
