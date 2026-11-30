<x-layout title="Log in">
    <div class="mx-auto max-w-md">
        <h1 class="mb-1 text-3xl font-bold tracking-tight">Welcome back</h1>
        <p class="mb-6 text-sm text-slate-600">Log in with your university email.</p>

        <form method="POST" action="{{ route('login.store') }}" class="card space-y-4" novalidate>
            @csrf

            <div>
                <label for="email" class="form-label">University email</label>
                <input id="email" name="email" type="email" value="{{ old('email') }}" required autofocus autocomplete="email" class="form-input">
                @error('email') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div>
                <label for="password" class="form-label">Password</label>
                <input id="password" name="password" type="password" required autocomplete="current-password" class="form-input">
                @error('password') <p class="form-error">{{ $message }}</p> @enderror
            </div>

            <div class="flex items-center justify-between gap-3">
                <label class="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" name="remember" value="1" @checked(old('remember')) class="size-4 rounded border-slate-300">
                    Remember me
                </label>
                <a href="{{ route('password.request') }}" class="text-sm font-semibold text-brand-600 hover:underline">Forgot password?</a>
            </div>

            <button type="submit" class="btn btn-primary w-full">Log in</button>

            <p class="text-center text-sm text-slate-600">
                New here? <a href="{{ route('register') }}" class="font-semibold text-brand-600 hover:underline">Create an account</a>
            </p>
        </form>
    </div>
</x-layout>
