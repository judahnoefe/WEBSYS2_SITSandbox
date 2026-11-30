<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\EmailVerificationController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\PostApprovalController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProgramController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\VoteController;
use Illuminate\Support\Facades\Route;

// ---- Public (guests and users) --------------------------------------------
Route::get('/', [PostController::class, 'index'])->name('home');
// Numeric ids only, so "/posts/create" is not mistaken for a post.
Route::resource('posts', PostController::class)->only(['index', 'show'])->where(['post' => '[0-9]+']);
Route::resource('programs', ProgramController::class)->only(['index', 'show'])->where(['program' => '[0-9]+']);
Route::get('/users/{user}', [ProfileController::class, 'showPublic'])->whereNumber('user')->name('users.show');
Route::view('/policy', 'policy')->name('policy');

// ---- Guests only -----------------------------------------------------------
Route::middleware('guest')->group(function () {
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register'])->name('register.store');
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.store');

    Route::get('/forgot-password', [PasswordResetController::class, 'request'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'email'])->middleware('throttle:6,1')->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'update'])->name('password.update');
});

// ---- Logged-in users (email not yet verified is fine) ------------------
Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    Route::get('/email/verify', [EmailVerificationController::class, 'notice'])->name('verification.notice');
    Route::get('/email/verify/{id}/{hash}', [EmailVerificationController::class, 'verify'])
        ->middleware('signed')->name('verification.verify');
    Route::post('/email/verification-notification', [EmailVerificationController::class, 'send'])
        ->middleware('throttle:6,1')->name('verification.send');

    Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::get('/profile/edit', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');

    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
    Route::get('/notifications/{id}', [NotificationController::class, 'show'])->name('notifications.show');
    Route::delete('/notifications/{id}', [NotificationController::class, 'destroy'])->name('notifications.destroy');
});

// ---- Logged-in users with a verified email --------------------------------
Route::middleware(['auth', 'verified'])->group(function () {
    Route::resource('posts', PostController::class)->except(['index', 'show']);
    Route::post('/posts/{post}/vote', [VoteController::class, 'store'])->name('posts.vote');
    Route::post('/posts/{post}/reports', [ReportController::class, 'store'])->name('posts.reports.store');

    Route::resource('posts.comments', CommentController::class)
        ->shallow()
        ->only(['store', 'update', 'destroy']);
});

// ---- Admins only -----------------------------------------------------------
Route::middleware(['auth', 'admin'])->group(function () {
    Route::patch('/posts/{post}/approve', [PostApprovalController::class, 'update'])->name('posts.approve');

    // Lookup records.
    Route::resource('programs', ProgramController::class)->except(['index', 'show']);

    Route::prefix('admin')->name('admin.')->group(function () {
        Route::get('/', Admin\DashboardController::class)->name('dashboard');
        Route::resource('reports', Admin\ReportController::class)->only(['index', 'update']);
        Route::resource('users', Admin\UserController::class)->only(['index', 'show', 'update']);
        Route::resource('tags', Admin\TagController::class)->only(['index', 'update', 'destroy']);
    });
});
