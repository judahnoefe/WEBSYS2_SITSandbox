<?php

namespace App\Http\Controllers;

use App\Models\Post;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Same three cases as the mobile app:
 *   no vote yet            → attach (new vote)
 *   same direction again   → detach (toggle off)
 *   opposite direction     → updateExistingPivot (change direction)
 */
class VoteController extends Controller
{
    public function store(Request $request, Post $post): RedirectResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['upvote', 'downvote'])],
        ]);

        $user = $request->user();

        abort_unless($post->isApproved(), 403);
        // BR-03: users cannot vote on their own posts.
        abort_if($post->user_id === $user->id, 403, 'You cannot vote on your own post.');

        $existing = $post->voters()->where('users.id', $user->id)->first();

        if (! $existing) {
            $post->voters()->attach($user->id, ['type' => $data['type']]);
        } elseif ($existing->pivot->type === $data['type']) {
            $post->voters()->detach($user->id);
        } else {
            $post->voters()->updateExistingPivot($user->id, ['type' => $data['type']]);
        }

        return back();
    }
}
