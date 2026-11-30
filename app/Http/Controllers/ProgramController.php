<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreProgramRequest;
use App\Models\AdminAction;
use App\Models\Program;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * index/show are public. create/store/edit/update/destroy are admin-only (lookup records).
 */
class ProgramController extends Controller
{
    public function index(): View
    {
        $programs = Program::query()
            ->withCount([
                'users',
                'posts' => fn ($q) => $q->where('posts.approval_status', 'approved'),
            ])
            ->orderBy('code')
            ->get();

        return view('programs.index', ['programs' => $programs]);
    }

    /** Has-many-through: posts reached through the program's users. */
    public function show(Program $program): View
    {
        $posts = $program->posts()
            ->where('posts.approval_status', 'approved')
            ->with(['user', 'tags'])
            ->withVoteCounts()
            ->latest('posts.created_at')
            ->paginate(10);

        return view('programs.show', [
            'program' => $program,
            'posts' => $posts,
        ]);
    }

    public function create(): View
    {
        return view('programs.create', ['program' => new Program]);
    }

    public function store(StoreProgramRequest $request): RedirectResponse
    {
        $program = Program::create($request->validated());

        AdminAction::record($request->user(), 'program_created', "Created program {$program->code}.");

        return redirect()->route('programs.index')->with('status', "Program {$program->code} created.");
    }

    public function edit(Program $program): View
    {
        return view('programs.edit', ['program' => $program]);
    }

    public function update(StoreProgramRequest $request, Program $program): RedirectResponse
    {
        $program->update($request->validated());

        AdminAction::record($request->user(), 'program_updated', "Updated program {$program->code}.");

        return redirect()->route('programs.index')->with('status', "Program {$program->code} updated.");
    }

    public function destroy(Request $request, Program $program): RedirectResponse
    {
        // users.program_id is restrictOnDelete: a program with members cannot be removed.
        if ($program->users()->exists()) {
            return back()->with('error', "{$program->code} still has members, so it cannot be deleted.");
        }

        $program->delete();

        AdminAction::record($request->user(), 'program_deleted', "Deleted program {$program->code}.");

        return redirect()->route('programs.index')->with('status', "Program {$program->code} deleted.");
    }
}
