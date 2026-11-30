@props(['title' => null])

@php
    $navLink = fn (bool $active) => 'hover:text-brand-600'.($active ? ' text-brand-600' : '');
    $unread = auth()->check() ? auth()->user()->unreadNotifications()->count() : 0;
@endphp

<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="A department-based public forum for the University of Baguio School of Information Technology.">
    <title>{{ $title ? $title.' · ' : '' }}{{ config('app.name', 'SIT Sandbox') }}</title>
    @vite('resources/css/app.css')
</head>
<body class="flex min-h-screen flex-col bg-page font-sans text-ink antialiased">
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
    </a>

    <header class="border-b border-slate-200 bg-white">
        <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4">
            <a href="{{ route('posts.index') }}" class="flex items-center gap-3" aria-label="SIT Sandbox home">
                <span class="grid size-10 place-items-center rounded-xl bg-brand-600 font-extrabold tracking-tighter text-white" aria-hidden="true">SS</span>
                <span class="grid leading-tight">
                    <strong class="text-[15px]">SIT Sandbox</strong>
                    <small class="hidden text-xs text-slate-500 sm:block">School of Information Technology</small>
                </span>
            </a>

            <nav class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-slate-600" aria-label="Main navigation">
                <a href="{{ route('posts.index') }}" class="{{ $navLink(request()->routeIs('posts.index', 'home')) }}">Board</a>
                <a href="{{ route('programs.index') }}" class="{{ $navLink(request()->routeIs('programs.*')) }}">Programs</a>

                @auth
                    @if (auth()->user()->isAdmin())
                        <a href="{{ route('admin.dashboard') }}" class="{{ $navLink(request()->routeIs('admin.*')) }}">Admin</a>
                    @endif

                    <a href="{{ route('notifications.index') }}" class="relative {{ $navLink(request()->routeIs('notifications.*')) }}">
                        Notifications
                        @if ($unread > 0)
                            <span class="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
                                {{ $unread > 99 ? '99+' : $unread }}<span class="sr-only"> unread</span>
                            </span>
                        @endif
                    </a>

                    <a href="{{ route('profile.show') }}" class="{{ $navLink(request()->routeIs('profile.*')) }}">
                        {{ auth()->user()->first_name }}
                        <span class="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-600">{{ auth()->user()->role_label }}</span>
                    </a>

                    <a href="{{ route('posts.create') }}" class="btn btn-primary py-1.5">New post</a>

                    <form method="POST" action="{{ route('logout') }}">
                        @csrf
                        <button type="submit" class="hover:text-brand-600">Log out</button>
                    </form>
                @endauth

                @guest
                    <a href="{{ route('login') }}" class="{{ $navLink(request()->routeIs('login')) }}">Log in</a>
                    <a href="{{ route('register') }}" class="btn btn-primary py-1.5">Register</a>
                @endguest
            </nav>
        </div>
    </header>

    @auth
        @unless (auth()->user()->hasVerifiedEmail() || request()->routeIs('verification.*'))
            <div class="border-b border-amber-200 bg-amber-50 text-sm text-amber-900">
                <div class="mx-auto max-w-5xl px-4 py-2">
                    Verify your email to start posting.
                    <a href="{{ route('verification.notice') }}" class="font-semibold underline">Get a verification link</a>
                </div>
            </div>
        @endunless
    @endauth

    <main id="main" class="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        @if (session('status'))
            <div class="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" role="status">
                {{ session('status') }}
            </div>
        @endif

        @if (session('error'))
            <div class="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
                {{ session('error') }}
            </div>
        @endif

        {{ $slot }}
    </main>

    <footer class="border-t border-slate-200 py-6 text-xs text-slate-500">
        <div class="mx-auto flex max-w-5xl flex-col justify-between gap-2 px-4 sm:flex-row">
            <span>SIT Sandbox · University of Baguio · <a href="{{ route('policy') }}" class="underline hover:text-brand-600">Community guidelines</a></span>
            <span>
                School of Information Technology
                {{-- Development aid: how many database queries this page ran. --}}
                @if (config('app.debug'))
                    · <span title="Database queries run by this page">{{ count(DB::getQueryLog()) }} queries</span>
                @endif
            </span>
        </div>
    </footer>
</body>
</html>
