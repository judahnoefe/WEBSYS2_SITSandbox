<x-layout title="Choose a new password">
    <div class="mx-auto max-w-md">
        <h1 class="mb-6 text-3xl font-bold tracking-tight">Choose a new password</h1>

        <form method="POST" action="{{ route('password.update') }}" class="card space-y-4" novalidate>
            @csrf
            <input type="hidden" name="token" value="{{ $token }}">

            <div>
                <label for="email" class="form-label">University email</label>
                <input id="email" name="email" type="email" value="{{ old('email', $email) }}" required autocomplete="email" class="form-input">
                @error('email') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="password" class="form-label">New password</label>
                <input id="password" name="password" type="password" required autocomplete="new-password" aria-describedby="password-help" class="form-input">
                <p id="password-help" class="mt-1 text-xs text-slate-500">
                    At least 8 characters, with an uppercase letter, a lowercase letter, a number and a special character.
                </p>
                @error('password') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="password_confirmation" class="form-label">Confirm new password</label>
                <input id="password_confirmation" name="password_confirmation" type="password" required autocomplete="new-password" class="form-input">
            </div>

            <button type="submit" class="btn btn-primary w-full">Reset password</button>
        </form>
    </div>
</x-layout>
