<x-layout title="Edit profile">
    <div class="mx-auto max-w-lg">
        <h1 class="mb-6 text-3xl font-bold tracking-tight">Edit profile</h1>

        <form method="POST" action="{{ route('profile.update') }}" class="card space-y-4" novalidate>
            @csrf
            @method('PUT')

            <div class="grid gap-4 sm:grid-cols-2">
                <div>
                    <label for="first_name" class="form-label">First name</label>
                    <input id="first_name" name="first_name" type="text" value="{{ old('first_name', $user->first_name) }}" maxlength="60" required autocomplete="given-name" class="form-input">
                    @error('first_name') <p class="form-error">{{ $message }}</p> @enderror
                </div>
                <div>
                    <label for="last_name" class="form-label">Last name</label>
                    <input id="last_name" name="last_name" type="text" value="{{ old('last_name', $user->last_name) }}" maxlength="60" required autocomplete="family-name" class="form-input">
                    @error('last_name') <p class="form-error">{{ $message }}</p> @enderror
                </div>
            </div>

            <div>
                <label for="email" class="form-label">University email</label>
                <input id="email" name="email" type="email" value="{{ old('email', $user->email) }}" required autocomplete="email" aria-describedby="email-help" class="form-input">
                <p id="email-help" class="mt-1 text-xs text-slate-500">If you change it, you'll need to verify the new address.</p>
                @error('email') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="program_id" class="form-label">Program</label>
                <select id="program_id" name="program_id" required class="form-input">
                    @foreach ($programs as $program)
                        <option value="{{ $program->id }}" @selected(old('program_id', $user->program_id) == $program->id)>
                            {{ $program->code }} — {{ $program->name }}
                        </option>
                    @endforeach
                </select>
                @error('program_id') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div class="flex justify-end gap-2">
                <a href="{{ route('profile.show') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">Save</button>
            </div>
        </form>
    </div>
</x-layout>
