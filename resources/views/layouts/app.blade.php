<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="A department-based public forum for the University of Baguio School of Information Technology.">
    <title>@yield('title', config('app.name', 'SIT Sandbox'))</title>
    @vite('resources/css/app.css')
</head>
<body>
    <a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header">
        <div class="container header-inner">
            <a class="brand" href="{{ route('home') }}" aria-label="SIT Sandbox home">
                <span class="brand-mark" aria-hidden="true">SS</span>
                <span class="brand-copy">
                    <strong>SIT Sandbox</strong>
                    <small>School of Information Technology</small>
                </span>
            </a>
            <nav class="site-nav" aria-label="Main navigation">
                <a href="#board">Public board</a>
                <a href="#about">About</a>
            </nav>
        </div>
    </header>

    <main id="main">
        @yield('content')
    </main>

    <footer class="site-footer">
        <div class="container footer-inner">
            <span>SIT Sandbox · University of Baguio</span>
            <span>School of Information Technology</span>
        </div>
    </footer>
</body>
</html>
