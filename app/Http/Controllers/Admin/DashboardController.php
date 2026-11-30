<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\Post;
use App\Models\Report;
use App\Models\User;
use Illuminate\View\View;

class DashboardController extends Controller
{
    public function __invoke(): View
    {
        return view('admin.dashboard', [
            'stats' => [
                'Pending posts' => Post::where('approval_status', 'pending')->count(),
                'Open reports' => Report::where('status', 'pending')->count(),
                'Users' => User::count(),
                'Posts' => Post::count(),
            ],
            'pendingPosts' => Post::where('approval_status', 'pending')
                ->with('user')
                ->oldest()
                ->limit(10)
                ->get(),
            'recentActions' => AdminAction::with('admin')->latest('created_at')->limit(10)->get(),
        ]);
    }
}
