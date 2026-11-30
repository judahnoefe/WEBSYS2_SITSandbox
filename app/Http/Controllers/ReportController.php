<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreReportRequest;
use App\Models\Post;
use App\Models\Report;
use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Notification;

/**
 * FR-15/16: users report a post with a reason.
 */
class ReportController extends Controller
{
    public function store(StoreReportRequest $request, Post $post): RedirectResponse
    {
        $user = $request->user();

        abort_unless($post->isApproved(), 404);
        abort_if($post->user_id === $user->id, 403, 'You cannot report your own post.');

        $report = new Report($request->validated());
        $report->post()->associate($post);
        $report->reporter()->associate($user);
        $report->save();

        // FR-21: admins are notified of new reports.
        Notification::send(
            User::where('role', User::ROLE_ADMIN)->get(),
            new ActivityNotification(
                'new_report',
                "New report on “{$post->title}”: {$report->reason}.",
                route('admin.reports.index'),
            ),
        );

        return redirect()->route('posts.show', $post)
            ->with('status', 'Thanks for the report. An admin will review it.');
    }
}
