<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCommentRequest;
use App\Http\Requests\UpdateCommentRequest;
use App\Models\AdminAction;
use App\Models\Comment;
use App\Models\Post;
use App\Notifications\ActivityNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class CommentController extends Controller
{
    public function store(StoreCommentRequest $request, Post $post): RedirectResponse
    {
        $user = $request->user();

        // Comments are only allowed on posts that are live on the board.
        abort_unless($post->isApproved(), 403);

        $comment = new Comment($request->validated());
        $comment->post()->associate($post);
        $comment->user()->associate($user);
        $comment->save();

        // Let the author know, unless they commented on their own post.
        if ($post->user_id !== $user->id) {
            $post->loadMissing('user')->user->notify(new ActivityNotification(
                'post_comment',
                "{$user->full_name} commented on your post “{$post->title}”.",
                route('posts.show', $post).'#comment-'.$comment->id,
            ));
        }

        return redirect()->to(route('posts.show', $post).'#comment-'.$comment->id)
            ->with('status', 'Comment added.');
    }

    public function update(UpdateCommentRequest $request, Comment $comment): RedirectResponse
    {
        // FR-13: only the author may edit their own comment.
        abort_unless($request->user()->id === $comment->user_id, 403);

        $comment->update($request->validated());

        return redirect()->to(route('posts.show', $comment->post_id).'#comment-'.$comment->id)
            ->with('status', 'Comment updated.');
    }

    public function destroy(Request $request, Comment $comment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->id === $comment->user_id || $user->isAdmin(), 403);

        $comment->delete();

        if ($user->id !== $comment->user_id) {
            AdminAction::record($user, 'comment_deleted', "Deleted a comment on post #{$comment->post_id}.");
            $comment->loadMissing('user')->user->notify(new ActivityNotification(
                'admin_comment_deleted',
                'An admin removed one of your comments.',
                route('posts.show', $comment->post_id),
            ));
        }

        return redirect()->to(route('posts.show', $comment->post_id).'#comments')
            ->with('status', 'Comment deleted.');
    }
}
