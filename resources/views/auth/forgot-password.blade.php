<x-layout title="Forgot password">
    <div class="mx-auto max-w-md">
        <h1 class="mb-1 text-3xl font-bold tracking-tight">Reset your password</h1>
        <p class="mb-6 text-sm text-slate-600">Enter your university email and we'll send you a link to choose a new password.</p>

        <form method="POST" action="{{ route('password.email') }}" class="card space-y-4" novalidate>
            @csrf

            <div>
                <label for="email" class="form-label">University email</label>
                <input id="email" name="email" type="email" value="{{ old('email') }}" required autofocus autocomplete="email" class="form-input">
                @error('email') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <button type="submit" class="btn btn-primary w-full">Send reset link</button>

            @if (app()->isLocal())
                <p class="text-xs text-slate-500">Local development: the email is written to <code>storage/logs/laravel.log</code>.</p>
            @endif

            <p class="text-center text-sm text-slate-600">
                <a href="{{ route('login') }}" class="font-semibold text-brand-600 hover:underline">Back to log in</a>
            </p>
        </form>
    </div>
</x-layout>
