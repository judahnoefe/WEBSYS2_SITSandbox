<?php

namespace App\Http\Controllers;

use App\Models\AdminAction;
use App\Models\Post;
use App\Notifications\ActivityNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Admin-only (see the 'admin' middleware on the route).
 */
class PostApprovalController extends Controller
{
    public function update(Request $request, Post $post): RedirectResponse
    {
        $post->approval_status = 'approved';
        $post->save();

        AdminAction::record($request->user(), 'post_approved', "Approved post #{$post->id} “{$post->title}”.");

        $post->loadMissing('user')->user->notify(new ActivityNotification(
            'post_approved',
            "Your post “{$post->title}” was approved and is now on the board.",
            route('posts.show', $post),
        ));

        return back()->with('status', 'Post approved and now visible on the board.');
    }
}
