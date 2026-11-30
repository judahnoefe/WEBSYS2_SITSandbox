<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePostRequest;
use App\Http\Requests\UpdatePostRequest;
use App\Models\AdminAction;
use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Illuminate\View\View;

class PostController extends Controller
{
    /** The public board: pinned announcements first, then newest or top-voted posts. */
    public function index(Request $request): View
    {
        $user = $request->user();
        $search = trim((string) $request->query('q'));
        $sort = $request->query('sort') === 'top' ? 'top' : 'new';
        $tag = $request->filled('tag') ? Tag::where('slug', $request->query('tag'))->first() : null;

        $posts = Post::query()
            ->visibleTo($user)
            ->when($search !== '', fn ($q) => $q->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('content', 'like', "%{$search}%");
            }))
            ->when($tag, fn ($q) => $q->whereHas('tags', fn ($t) => $t->whereKey($tag->id)))
            ->with(['user', 'tags'])
            ->withVoteCounts()
            ->orderByDesc('is_pinned')
            ->when($sort === 'top', fn ($q) => $q->orderByRaw('upvotes_count - downvotes_count DESC'))
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return view('posts.index', [
            'posts' => $posts,
            'search' => $search,
            'sort' => $sort,
            'activeTag' => $tag,
            'popularTags' => Tag::withCount('posts')->orderByDesc('posts_count')->orderBy('name')->limit(12)->get(),
            'userVotes' => $this->votesFor($user, $posts->pluck('id')),
        ]);
    }

    public function create(): View
    {
        return view('posts.create', ['post' => new Post, 'tagInput' => '']);
    }

    public function store(StorePostRequest $request): RedirectResponse
    {
        $user = $request->user();

        $post = new Post($request->validated());
        $post->user()->associate($user);
        // Student posts wait for an admin; educator and admin posts go live immediately.
        $post->approval_status = $user->isStudent() ? 'pending' : 'approved';
        $post->is_pinned = $request->validated('is_pinned');
        $post->save();

        $post->syncTags($request->tagNames(), $user);

        if ($post->is_pinned) {
            $this->announce($post, $user);
        }

        $message = $post->isApproved()
            ? 'Post published.'
            : 'Post submitted. It will appear on the board once an admin approves it.';

        return redirect()->route('posts.show', $post)->with('status', $message);
    }

    public function show(Request $request, Post $post): View
    {
        $user = $request->user();

        // Pending posts are only visible to their author and admins.
        abort_unless(
            $post->isApproved() || $user?->id === $post->user_id || $user?->isAdmin(),
            404
        );

        $post->load(['user', 'tags', 'comments' => fn ($q) => $q->with('user')->oldest()])
            ->loadCount([
                'voters as upvotes_count' => fn ($q) => $q->where('votes.type', 'upvote'),
                'voters as downvotes_count' => fn ($q) => $q->where('votes.type', 'downvote'),
            ]);

        // Who added each tag (pivot->added_by), looked up in one query.
        $taggers = User::whereIn('id', $post->tags->pluck('pivot.added_by')->filter()->unique())
            ->get()
            ->keyBy('id');

        return view('posts.show', [
            'post' => $post,
            'taggers' => $taggers,
            'userVote' => $this->votesFor($user, collect([$post->id]))->get($post->id),
            'hasReported' => $user ? $post->reports()->where('user_id', $user->id)->exists() : false,
        ]);
    }

    public function edit(Request $request, Post $post): View
    {
        $this->authorizeOwner($request->user(), $post);

        $post->load(['tags', 'user']);

        return view('posts.edit', [
            'post' => $post,
            'tagInput' => $post->tags->pluck('name')->join(', '),
        ]);
    }

    public function update(UpdatePostRequest $request, Post $post): RedirectResponse
    {
        $user = $request->user();
        $this->authorizeOwner($user, $post);

        $wasPinned = $post->is_pinned;

        $post->fill($request->validated());
        $post->is_pinned = $request->validated('is_pinned');
        $post->save();

        $post->syncTags($request->tagNames(), $user);

        if ($post->is_pinned && ! $wasPinned) {
            $this->announce($post, $user);
        }

        if ($user->isAdmin() && $user->id !== $post->user_id) {
            AdminAction::record($user, 'post_edited', "Edited post #{$post->id} “{$post->title}”.");
        }

        return redirect()->route('posts.show', $post)->with('status', 'Post updated.');
    }

    public function destroy(Request $request, Post $post): RedirectResponse
    {
        $user = $request->user();
        $this->authorizeOwner($user, $post);

        $post->delete(); // soft delete (BR-06)

        if ($user->id !== $post->user_id) {
            AdminAction::record($user, 'post_deleted', "Deleted post #{$post->id} “{$post->title}”.");
            $post->loadMissing('user')->user->notify(new ActivityNotification(
                'admin_post_deleted',
                "An admin removed your post “{$post->title}”.",
            ));
        }

        return redirect()->route('posts.index')->with('status', 'Post deleted.');
    }

    /** Only the author or an admin may change a post. */
    private function authorizeOwner(User $user, Post $post): void
    {
        abort_unless($user->id === $post->user_id || $user->isAdmin(), 403);
    }

    /** FR-20: tell every other active user about a new announcement. */
    private function announce(Post $post, User $author): void
    {
        $recipients = User::where('status', 'verified')->whereKeyNot($author->id)->get();

        Notification::send($recipients, new ActivityNotification(
            'new_announcement',
            "New announcement from {$author->full_name}: “{$post->title}”",
            route('posts.show', $post),
        ));
    }

    /**
     * The current user's votes on the given posts, as [post_id => 'upvote'|'downvote'].
     * One query for the whole page instead of one per post.
     */
    private function votesFor(?User $user, Collection $postIds): Collection
    {
        if (! $user || $postIds->isEmpty()) {
            return collect();
        }

        return $user->votedPosts()
            ->whereIn('posts.id', $postIds)
            ->pluck('votes.type', 'posts.id');
    }
}
