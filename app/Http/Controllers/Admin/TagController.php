<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\Tag;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/**
 * Tags are a lookup table: users create them from the post form, admins rename or remove them.
 */
class TagController extends Controller
{
    public function index(): View
    {
        return view('admin.tags.index', [
            'tags' => Tag::withCount('posts')->orderBy('name')->paginate(30),
        ]);
    }

    public function update(Request $request, Tag $tag): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:'.Tag::NAME_MAX, 'regex:/^[\pL\pN][\pL\pN \-]*$/u', Rule::unique('tags', 'name')->ignore($tag)],
        ]);

        $old = $tag->name;
        $tag->update(['name' => $data['name'], 'slug' => str($data['name'])->slug()]);

        AdminAction::record($request->user(), 'tag_renamed', "Renamed tag “{$old}” to “{$tag->name}”.");

        return back()->with('status', 'Tag renamed.');
    }

    public function destroy(Request $request, Tag $tag): RedirectResponse
    {
        $tag->delete(); // post_tag rows are removed by cascadeOnDelete

        AdminAction::record($request->user(), 'tag_deleted', "Deleted tag “{$tag->name}”.");

        return back()->with('status', "Tag “{$tag->name}” deleted.");
    }
}
