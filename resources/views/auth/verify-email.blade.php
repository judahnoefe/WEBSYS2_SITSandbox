<x-layout title="Verify your email">
    <div class="mx-auto max-w-lg">
        <h1 class="mb-1 text-3xl font-bold tracking-tight">Verify your email</h1>
        <p class="mb-6 text-sm text-slate-600">
            We sent a verification link to <strong>{{ auth()->user()->email }}</strong>.
            Open it to finish setting up your account. You can browse the board in the meantime,
            but posting, commenting, voting and reporting need a verified email.
        </p>

        <div class="card space-y-4">
            <form method="POST" action="{{ route('verification.send') }}">
                @csrf
                <button type="submit" class="btn btn-primary w-full">Resend verification email</button>
            </form>

            @if ($devLink)
                <div class="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <p class="mb-1 font-semibold">Local development</p>
                    <p class="mb-2">Emails are written to <code>storage/logs/laravel.log</code> instead of being sent. You can also use this link:</p>
                    <a href="{{ $devLink }}" class="break-all font-semibold underline">Verify my email now</a>
                </div>
            @endif
        </div>
    </div>
</x-layout>
