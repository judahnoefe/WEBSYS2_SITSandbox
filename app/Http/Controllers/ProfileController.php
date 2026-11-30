<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateProfileRequest;
use App\Models\Program;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class ProfileController extends Controller
{
    /** The logged-in user's own profile: all their posts (including anonymous and pending) and stats. */
    public function show(Request $request): View
    {
        $user = $request->user()->load('program');

        $posts = $user->posts()
            ->with(['user', 'tags'])
            ->withVoteCounts()
            ->latest()
            ->paginate(10);

        $stats = [
            'Posts' => $user->posts()->count(),
            'Comments written' => $user->comments()->count(),
            'Upvotes received' => $user->posts()->join('votes', 'votes.post_id', '=', 'posts.id')->where('votes.type', 'upvote')->count(),
            'Comments received' => $user->posts()->join('comments', 'comments.post_id', '=', 'posts.id')->where('comments.user_id', '!=', $user->id)->count(),
        ];

        return view('profile.show', ['user' => $user, 'posts' => $posts, 'stats' => $stats]);
    }

    public function edit(Request $request): View
    {
        return view('profile.edit', [
            'user' => $request->user(),
            'programs' => Program::orderBy('code')->get(),
        ]);
    }

    public function update(UpdateProfileRequest $request): RedirectResponse
    {
        $user = $request->user();
        $user->fill($request->validated());

        $emailChanged = $user->isDirty('email');
        if ($emailChanged) {
            // A new address has to be verified again.
            $user->email_verified_at = null;
        }

        $user->save();

        if ($emailChanged) {
            $user->sendEmailVerificationNotification();

            return redirect()->route('verification.notice')
                ->with('status', 'Profile saved. Please verify your new email address.');
        }

        return redirect()->route('profile.show')->with('status', 'Profile updated.');
    }

    /** Public profile of another user. Anonymous and pending posts are never listed here. */
    public function showPublic(Request $request, User $user): View|RedirectResponse
    {
        if ($request->user()?->is($user)) {
            return redirect()->route('profile.show');
        }

        $user->load('program');

        $posts = $user->posts()
            ->where('approval_status', 'approved')
            ->where('is_anonymous', false)
            ->with(['user', 'tags'])
            ->withVoteCounts()
            ->latest()
            ->paginate(10);

        return view('profile.public', ['user' => $user, 'posts' => $posts]);
    }
}
