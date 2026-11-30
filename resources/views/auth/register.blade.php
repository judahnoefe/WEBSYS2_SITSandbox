<x-layout title="Register">
    <div class="mx-auto max-w-lg">
        <h1 class="mb-1 text-3xl font-bold tracking-tight">Create your account</h1>
        <p class="mb-6 text-sm text-slate-600">
            Use your university email. Students use <strong>@s.ubaguio.edu</strong>, educators use <strong>@e.ubaguio.edu</strong>.
        </p>

        <form method="POST" action="{{ route('register.store') }}" class="card space-y-4" novalidate>
            @csrf

            <div class="grid gap-4 sm:grid-cols-2">
                <div>
                    <label for="first_name" class="form-label">First name</label>
                    <input id="first_name" name="first_name" type="text" value="{{ old('first_name') }}" maxlength="60" required autocomplete="given-name" class="form-input">
                    @error('first_name') <p class="form-error">{{ $message }}</p> @enderror
                </div>
                <div>
                    <label for="last_name" class="form-label">Last name</label>
                    <input id="last_name" name="last_name" type="text" value="{{ old('last_name') }}" maxlength="60" required autocomplete="family-name" class="form-input">
                    @error('last_name') <p class="form-error">{{ $message }}</p> @enderror
                </div>
            </div>

            <div>
                <label for="email" class="form-label">University email</label>
                <input id="email" name="email" type="email" value="{{ old('email') }}" required autocomplete="email" placeholder="you@s.ubaguio.edu" class="form-input">
                @error('email') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="program_id" class="form-label">Program</label>
                <select id="program_id" name="program_id" required class="form-input">
                    <option value="">Select a program</option>
                    @foreach ($programs as $program)
                        <option value="{{ $program->id }}" @selected(old('program_id') == $program->id)>
                            {{ $program->code }} — {{ $program->name }}
                        </option>
                    @endforeach
                </select>
                @error('program_id') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="password" class="form-label">Password</label>
                <input id="password" name="password" type="password" required autocomplete="new-password" aria-describedby="password-help" class="form-input">
                <p id="password-help" class="mt-1 text-xs text-slate-500">
                    At least 8 characters, with an uppercase letter, a lowercase letter, a number and a special character.
                </p>
                @error('password') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="password_confirmation" class="form-label">Confirm password</label>
                <input id="password_confirmation" name="password_confirmation" type="password" required autocomplete="new-password" class="form-input">
            </div>

            <button type="submit" class="btn btn-primary w-full">Create account</button>

            <p class="text-center text-sm text-slate-600">
                Already have an account? <a href="{{ route('login') }}" class="font-semibold text-brand-600 hover:underline">Log in</a>
            </p>
        </form>
    </div>
</x-layout>
