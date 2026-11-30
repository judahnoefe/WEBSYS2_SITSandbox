<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\Program;
use App\Models\Report;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ModerationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_non_admin_gets_403_on_every_admin_page(): void
    {
        $user = User::factory()->educator()->create();
        $program = Program::factory()->create();

        foreach ([
            route('admin.dashboard'),
            route('admin.reports.index'),
            route('admin.users.index'),
            route('admin.users.show', $user),
            route('admin.tags.index'),
            route('programs.create'),
            route('programs.edit', $program),
        ] as $url) {
            $this->actingAs($user)->get($url)->assertForbidden();
        }
    }

    public function test_admin_pages_load(): void
    {
        $admin = User::factory()->admin()->create();
        $post = Post::factory()->pending()->create();
        $post->syncTags(['Exam'], $post->user);

        foreach ([
            route('admin.dashboard'),
            route('admin.reports.index'),
            route('admin.users.index', ['q' => $post->user->last_name]),
            route('admin.users.show', $post->user),
            route('admin.tags.index'),
        ] as $url) {
            $this->actingAs($admin)->get($url)->assertOk();
        }
    }

    public function test_admin_approves_post_and_author_is_notified(): void
    {
        $post = Post::factory()->pending()->create();

        $this->actingAs(User::factory()->create())->patch(route('posts.approve', $post))->assertForbidden();
        $this->actingAs(User::factory()->admin()->create())->patch(route('posts.approve', $post))->assertRedirect();

        $this->assertTrue($post->fresh()->isApproved());
        $this->assertSame(1, $post->user->notifications()->count());
        $this->assertDatabaseHas('admin_actions', ['action' => 'post_approved']);
    }

    public function test_report_once_then_admin_removes_post_and_reporters_are_notified(): void
    {
        $admin = User::factory()->admin()->create();
        $post = Post::factory()->create();
        [$first, $second] = User::factory()->count(2)->create();

        $report = fn (User $u) => $this->actingAs($u)->post(route('posts.reports.store', $post), ['reason' => 'Spam or off-topic']);

        $report($first)->assertSessionHasNoErrors();
        $report($first)->assertSessionHasErrors('reason'); // BR-04: only once
        $report($second)->assertSessionHasNoErrors();
        $this->assertDatabaseCount('reports', 2);
        $this->assertSame(2, $admin->notifications()->count());

        // BR-05: still visible until an admin acts.
        $this->get(route('posts.show', $post))->assertOk();

        $this->actingAs($admin)
            ->patch(route('admin.reports.update', Report::first()), ['action' => 'remove_post'])
            ->assertRedirect();

        $this->assertSoftDeleted($post);
        $this->assertSame(0, Report::where('status', 'pending')->count());
        $this->assertSame(1, $first->notifications()->count());
        $this->assertSame(1, $second->notifications()->count());
        $this->assertSame(1, $post->user->notifications()->count());
    }

    public function test_cannot_report_own_post_and_other_needs_details(): void
    {
        $post = Post::factory()->create();

        $this->actingAs($post->user)->post(route('posts.reports.store', $post), ['reason' => 'Other', 'details' => 'x'])->assertForbidden();
        $this->actingAs(User::factory()->create())->post(route('posts.reports.store', $post), ['reason' => 'Other'])->assertSessionHasErrors('details');
    }

    public function test_admin_dismisses_report(): void
    {
        $post = Post::factory()->create();
        $reporter = User::factory()->create();
        $this->actingAs($reporter)->post(route('posts.reports.store', $post), ['reason' => 'Spam or off-topic']);

        $this->actingAs(User::factory()->admin()->create())
            ->patch(route('admin.reports.update', Report::first()), ['action' => 'dismiss']);

        $this->assertSame('dismissed', Report::first()->status);
        $this->assertNotSoftDeleted($post);
        $this->assertSame(1, $reporter->notifications()->count());
    }

    public function test_admin_suspends_bans_and_reinstates_users(): void
    {
        $admin = User::factory()->admin()->create();
        $user = User::factory()->create();

        $this->actingAs($admin)->patch(route('admin.users.update', $user), ['action' => 'suspend', 'days' => 7, 'reason' => 'Spam'])->assertRedirect();
        $this->assertSame('suspended', $user->fresh()->status);
        $this->assertTrue($user->fresh()->suspended_until->isAfter(now()->addDays(6)));

        $this->actingAs($admin)->patch(route('admin.users.update', $user), ['action' => 'ban', 'reason' => 'Repeated spam']);
        $this->assertSame('banned', $user->fresh()->status);

        $this->actingAs($admin)->patch(route('admin.users.update', $user), ['action' => 'reinstate']);
        $this->assertSame('verified', $user->fresh()->status);
        $this->assertSame(3, $user->notifications()->count());

        // Invalid suspension lengths and admin targets are refused.
        $this->actingAs($admin)->patch(route('admin.users.update', $user), ['action' => 'suspend', 'days' => 999, 'reason' => 'x'])->assertSessionHasErrors('days');
        $this->actingAs($admin)->patch(route('admin.users.update', User::factory()->admin()->create()), ['action' => 'ban', 'reason' => 'x'])->assertForbidden();
    }

    public function test_admin_manages_programs_with_unique_codes(): void
    {
        $admin = User::factory()->admin()->create();
        $bsit = Program::factory()->create(['code' => 'BSIT']);
        $empty = Program::factory()->create(['code' => 'OLD']);

        // Saving a program with its own code is allowed (unique ignore), taking another's is not.
        $this->actingAs($admin)->put(route('programs.update', $bsit), ['code' => 'BSIT', 'name' => 'Renamed'])->assertSessionHasNoErrors();
        $this->actingAs($admin)->put(route('programs.update', $empty), ['code' => 'BSIT', 'name' => 'Clash'])->assertSessionHasErrors('code');

        $this->actingAs($admin)->post(route('programs.store'), ['code' => 'BSDS', 'name' => 'Data Science'])->assertRedirect(route('programs.index'));
        $this->assertDatabaseHas('programs', ['code' => 'BSDS']);

        // restrictOnDelete: a program with members cannot be deleted.
        User::factory()->for($bsit)->create();
        $this->actingAs($admin)->delete(route('programs.destroy', $bsit))->assertSessionHas('error');
        $this->assertModelExists($bsit);

        $this->actingAs($admin)->delete(route('programs.destroy', $empty));
        $this->assertModelMissing($empty);
    }

    public function test_admin_renames_and_deletes_tags(): void
    {
        $admin = User::factory()->admin()->create();
        $post = Post::factory()->create();
        $post->syncTags(['Exm'], $post->user);
        $tag = Tag::first();

        $this->actingAs($admin)->patch(route('admin.tags.update', $tag), ['name' => 'Exam'])->assertRedirect();
        $this->assertSame('exam', $tag->fresh()->slug);

        $this->actingAs($admin)->delete(route('admin.tags.destroy', $tag->fresh()));
        $this->assertDatabaseCount('post_tag', 0);
    }
}
