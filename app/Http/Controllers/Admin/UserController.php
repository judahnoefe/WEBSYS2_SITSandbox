<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateUserStatusRequest;
use App\Models\AdminAction;
use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class UserController extends Controller
{
    /** Server-side search, so users on later pages are still found. */
    public function index(Request $request): View
    {
        $search = trim((string) $request->query('q'));
        $status = $request->query('status');

        $users = User::query()
            ->when($search !== '', fn ($q) => $q->where(function ($q) use ($search) {
                $q->where('email', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%");
            }))
            ->when(in_array($status, ['verified', 'suspended', 'banned'], true), fn ($q) => $q->where('status', $status))
            ->with('program')
            ->withCount('posts')
            ->orderBy('last_name')
            ->paginate(15)
            ->withQueryString();

        return view('admin.users.index', ['users' => $users, 'search' => $search, 'status' => $status]);
    }

    public function show(User $user): View
    {
        $user->load('program')->loadCount(['posts', 'comments', 'reports']);

        return view('admin.users.show', [
            'user' => $user,
            'recentPosts' => $user->posts()->withTrashed()->latest()->limit(10)->get(),
            'suspendOptions' => UpdateUserStatusRequest::SUSPEND_DAYS,
        ]);
    }

    public function update(UpdateUserStatusRequest $request, User $user): RedirectResponse
    {
        $admin = $request->user();
        abort_if($user->isAdmin(), 403, 'Admin accounts cannot be suspended or banned here.');

        $data = $request->validated();

        switch ($data['action']) {
            case 'suspend':
                $user->forceFill([
                    'status' => 'suspended',
                    'suspended_until' => now()->addDays((int) $data['days']),
                    'status_reason' => $data['reason'],
                ])->save();
                $summary = "suspended for {$data['days']} ".str('day')->plural((int) $data['days']);
                break;

            case 'ban':
                $user->forceFill(['status' => 'banned', 'suspended_until' => null, 'status_reason' => $data['reason']])->save();
                $summary = 'banned';
                break;

            default:
                $user->forceFill(['status' => 'verified', 'suspended_until' => null, 'status_reason' => null])->save();
                $summary = 'reinstated';
        }

        $user->notify(new ActivityNotification(
            'admin_user_'.$data['action'],
            "Your account was {$summary}.".(isset($data['reason']) ? " Reason: {$data['reason']}" : ''),
        ));

        AdminAction::record($admin, 'user_'.$data['action'], "{$user->full_name} ({$user->email}) was {$summary}.");

        return back()->with('status', "{$user->full_name} was {$summary}.");
    }
}
