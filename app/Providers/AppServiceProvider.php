<?php

namespace App\Providers;

use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Throw an error during development whenever a relationship is lazy loaded (N+1 queries).
        Model::preventLazyLoading(! app()->isProduction());

        // In debug mode, record queries so the footer can show how many a page ran.
        if (config('app.debug') && ! app()->runningInConsole()) {
            DB::enableQueryLog();
        }

        // Gates used by @can in the views. Controllers and middleware still enforce the same rules.
        Gate::define('admin', fn (User $user) => $user->isAdmin());
        Gate::define('manage-post', fn (User $user, Post $post) => $user->id === $post->user_id || $user->isAdmin());
        Gate::define('delete-comment', fn (User $user, Comment $comment) => $user->id === $comment->user_id || $user->isAdmin());

        // The unread-notification badge in the navigation. The query runs here so the layout view doesn't run it.
        View::composer('components.layout', function ($view) {
            $user = auth()->user();
            $view->with('unread', $user ? $user->unreadNotifications()->count() : 0);
        });
    }
}
