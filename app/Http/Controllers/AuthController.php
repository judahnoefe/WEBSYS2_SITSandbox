<?php

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Models\Program;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\View\View;

/**
 * Hand-built registration, login and logout (no starter kit).
 */
class AuthController extends Controller
{
    private const MAX_LOGIN_ATTEMPTS = 5;

    public function showRegister(): View
    {
        return view('auth.register', [
            'programs' => Program::orderBy('code')->get(),
        ]);
    }

    public function register(RegisterRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $user = new User($data);
        // Role is never taken from the form: it comes from the email domain.
        $user->role = User::roleFromEmail($data['email']);
        $user->status = 'verified';
        $user->save();

        // Sends the email verification link (MAIL_MAILER=log writes it to storage/logs/laravel.log).
        event(new Registered($user));

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('verification.notice')
            ->with('status', "Welcome to SIT Sandbox, {$user->first_name}! Please verify your email to start posting.");
    }

    public function showLogin(): View
    {
        return view('auth.login');
    }

    public function login(LoginRequest $request): RedirectResponse
    {
        $credentials = $request->validated();
        $throttleKey = $credentials['email'].'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, self::MAX_LOGIN_ATTEMPTS)) {
            $seconds = RateLimiter::availableIn($throttleKey);

            return back()
                ->withErrors(['email' => "Too many login attempts. Try again in {$seconds} seconds."])
                ->onlyInput('email');
        }

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            RateLimiter::hit($throttleKey, 60);

            return back()
                ->withErrors(['email' => 'These credentials do not match our records.'])
                ->onlyInput('email');
        }

        RateLimiter::clear($throttleKey);

        // Suspended or banned accounts cannot sign in.
        $user = Auth::user();
        if (! $user->isActive()) {
            Auth::logout();

            return back()
                ->withErrors(['email' => $user->inactiveMessage()])
                ->onlyInput('email');
        }

        $request->session()->regenerate();

        return redirect()->intended(route('posts.index'))
            ->with('status', 'Logged in successfully.');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('posts.index')->with('status', 'You have been logged out.');
    }
}
