<?php

namespace App\Providers;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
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
    }
}
