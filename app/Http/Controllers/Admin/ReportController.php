<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\Report;
use App\Notifications\ActivityNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/**
 * FR-17/18: admins review reports and either dismiss them or remove the post.
 * BR-05: a reported post stays visible until an admin acts.
 */
class ReportController extends Controller
{
    public function index(Request $request): View
    {
        $status = in_array($request->query('status'), ['pending', 'dismissed', 'resolved', 'all'], true)
            ? $request->query('status')
            : 'pending';

        $reports = Report::query()
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->with(['post.user', 'reporter', 'handler'])
            ->latest()
            ->paginate(15)
            ->withQueryString();

        return view('admin.reports.index', ['reports' => $reports, 'status' => $status]);
    }

    public function update(Request $request, Report $report): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(['dismiss', 'remove_post'])],
        ]);

        abort_unless($report->status === 'pending', 409, 'This report has already been handled.');

        $admin = $request->user();
        $report->load('post.user');
        $post = $report->post;

        if ($data['action'] === 'remove_post') {
            $post->delete(); // soft delete

            // Every pending report on this post is resolved by the same action.
            $handled = $post->reports()->where('status', 'pending')->with('reporter')->get();
            $post->reports()->where('status', 'pending')->update([
                'status' => 'resolved',
                'handled_by' => $admin->id,
                'handled_at' => now(),
            ]);

            $post->user->notify(new ActivityNotification(
                'admin_post_deleted',
                "An admin removed your post “{$post->title}” after it was reported.",
            ));

            AdminAction::record($admin, 'post_removed', "Removed reported post #{$post->id} “{$post->title}”.");
            $message = 'Post removed and reports resolved.';
            $outcome = 'The post was removed.';
        } else {
            $report->forceFill(['status' => 'dismissed', 'handled_by' => $admin->id, 'handled_at' => now()])->save();
            $handled = collect([$report->load('reporter')]);

            AdminAction::record($admin, 'report_dismissed', "Dismissed report #{$report->id} on post #{$post->id}.");
            $message = 'Report dismissed.';
            $outcome = 'No action was needed.';
        }

        // FR-19: reporters are told their report was handled.
        foreach ($handled as $handledReport) {
            $handledReport->reporter->notify(new ActivityNotification(
                'report_handled',
                "Your report on “{$post->title}” was reviewed. {$outcome}",
            ));
        }

        return back()->with('status', $message);
    }
}
