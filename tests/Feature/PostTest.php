<?php

namespace Tests\Feature;

use App\Models\Comment;
use App\Models\Post;
use App\Models\Program;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PostTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_guest_sees_board_and_post_without_edit_controls(): void
    {
        $post = Post::factory()->create(['title' => 'Hello board']);

        $this->get(route('home'))->assertOk()->assertSeeText('Hello board');
        $this->get(route('posts.show', $post))
            ->assertOk()
            ->assertSeeText('Hello board')
            ->assertDontSee(route('posts.edit', $post));
    }

    public function test_guest_is_redirected_from_create_form(): void
    {
        $this->get(route('posts.create'))->assertRedirect(route('login'));
    }

    public function test_student_post_is_pending_and_educator_post_is_approved(): void
    {
        $student = User::factory()->create();
        $educator = User::factory()->educator()->create();

        $this->actingAs($student)->post(route('posts.store'), ['title' => 'S', 'content' => 'Student post']);
        $this->actingAs($educator)->post(route('posts.store'), ['title' => 'E', 'content' => 'Educator post', 'user_id' => $student->id]);

        $this->assertSame('pending', Post::firstWhere('title', 'S')->approval_status);
        $educatorPost = Post::firstWhere('title', 'E');
        $this->assertSame('approved', $educatorPost->approval_status);
        // The poster always comes from the logged-in account, never the form.
        $this->assertSame($educator->id, $educatorPost->user_id);
    }

    public function test_pending_post_is_hidden_from_others(): void
    {
        $post = Post::factory()->pending()->create();

        $this->get(route('posts.show', $post))->assertNotFound();
        $this->actingAs($post->user)->get(route('posts.show', $post))->assertOk();
    }

    public function test_owner_can_edit_and_other_user_gets_403(): void
    {
        $post = Post::factory()->create();
        $other = User::factory()->create();

        $this->actingAs($post->user)
            ->put(route('posts.update', $post), ['title' => 'Updated', 'content' => 'New body'])
            ->assertRedirect(route('posts.show', $post))
            ->assertSessionHas('status', 'Post updated.');

        $this->actingAs($other)->get(route('posts.edit', $post))->assertForbidden();
        $this->actingAs($other)->put(route('posts.update', $post), ['title' => 'X', 'content' => 'Y'])->assertForbidden();
        $this->actingAs($other)->delete(route('posts.destroy', $post))->assertForbidden();
    }

    public function test_admin_can_edit_any_post_including_anonymous_student_post(): void
    {
        $post = Post::factory()->anonymous()->create();
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->get(route('posts.edit', $post))->assertOk();
        $this->actingAs($admin)
            ->put(route('posts.update', $post), ['title' => 'Fixed typo', 'content' => 'Body', 'is_anonymous' => '1'])
            ->assertSessionHasNoErrors();

        $this->assertTrue($post->fresh()->is_anonymous);
        $this->assertSame('Fixed typo', $post->fresh()->title);
    }

    public function test_delete_is_soft(): void
    {
        $post = Post::factory()->create();

        $this->actingAs($post->user)->delete(route('posts.destroy', $post))->assertRedirect(route('posts.index'));

        $this->assertSoftDeleted($post);
        $this->get(route('posts.show', $post))->assertNotFound();
    }

    public function test_invalid_post_shows_errors_keeps_input_and_saves_nothing(): void
    {
        $this->actingAs(User::factory()->create())
            ->from(route('posts.create'))
            ->post(route('posts.store'), ['title' => '', 'content' => str_repeat('x', 2001), 'tags' => 'ok, bad*tag'])
            ->assertRedirect(route('posts.create'))
            ->assertSessionHasErrors(['title', 'content', 'tags'])
            ->assertSessionHasInput('tags', 'ok, bad*tag');

        $this->assertDatabaseCount('posts', 0);
    }

    public function test_only_students_can_post_anonymously_and_only_faculty_can_pin(): void
    {
        $this->actingAs(User::factory()->educator()->create())
            ->post(route('posts.store'), ['title' => 'T', 'content' => 'C', 'is_anonymous' => '1'])
            ->assertSessionHasErrors('is_anonymous');

        $this->actingAs(User::factory()->create())
            ->post(route('posts.store'), ['title' => 'T', 'content' => 'C', 'is_pinned' => '1'])
            ->assertSessionHasErrors('is_pinned');
    }

    public function test_tags_are_synced_with_pivot_data(): void
    {
        $author = User::factory()->create();

        $this->actingAs($author)->post(route('posts.store'), [
            'title' => 'Tagged', 'content' => 'Body', 'tags' => 'Exam, #enrollment, exam',
        ]);
        $post = Post::firstWhere('title', 'Tagged');

        // Duplicates removed, "#" stripped, and the tagger recorded on the pivot.
        $this->assertEqualsCanonicalizing(['Exam', 'enrollment'], $post->tags->pluck('name')->all());
        $this->assertDatabaseHas('post_tag', ['post_id' => $post->id, 'added_by' => $author->id]);

        // An admin edits the tags: the kept tag keeps its original tagger, the new one records the admin.
        $admin = User::factory()->admin()->create();
        $this->actingAs($admin)->put(route('posts.update', $post), ['title' => 'Tagged', 'content' => 'Body', 'tags' => 'Exam, Facilities']);

        $exam = Tag::firstWhere('slug', 'exam');
        $facilities = Tag::firstWhere('slug', 'facilities');
        $this->assertDatabaseHas('post_tag', ['post_id' => $post->id, 'tag_id' => $exam->id, 'added_by' => $author->id]);
        $this->assertDatabaseHas('post_tag', ['post_id' => $post->id, 'tag_id' => $facilities->id, 'added_by' => $admin->id]);
        $this->assertDatabaseMissing('post_tag', ['post_id' => $post->id, 'tag_id' => Tag::firstWhere('slug', 'enrollment')->id]);

        // The pivot data is shown on the page, and the board can filter by tag.
        $this->actingAs($author)->get(route('posts.show', $post))->assertSeeText('#Facilities')->assertSeeText('added');
        $this->get(route('posts.index', ['tag' => 'facilities']))->assertSeeText('Tagged');
    }

    public function test_pinned_announcement_goes_to_top_and_notifies_everyone(): void
    {
        $student = User::factory()->create();
        Post::factory()->create(['title' => 'Newer normal post']);
        $educator = User::factory()->educator()->create();

        $this->travel(-1)->days();
        $this->actingAs($educator)->post(route('posts.store'), ['title' => 'Exam week reminder', 'content' => 'Read this', 'is_pinned' => '1']);
        $this->travelBack();

        $this->get(route('posts.index'))->assertSeeTextInOrder(['Exam week reminder', 'Newer normal post']);
        $this->assertSame(1, $student->notifications()->count());
    }

    public function test_vote_attach_change_and_toggle_off(): void
    {
        $post = Post::factory()->create();
        $voter = User::factory()->create();
        $vote = fn (string $type) => $this->actingAs($voter)->post(route('posts.vote', $post), ['type' => $type]);

        $vote('upvote');
        $this->assertDatabaseHas('votes', ['post_id' => $post->id, 'user_id' => $voter->id, 'type' => 'upvote']);

        $vote('downvote');
        $this->assertDatabaseHas('votes', ['post_id' => $post->id, 'user_id' => $voter->id, 'type' => 'downvote']);
        $this->assertDatabaseCount('votes', 1);

        $vote('downvote');
        $this->assertDatabaseCount('votes', 0);
    }

    public function test_cannot_vote_on_own_post(): void
    {
        $post = Post::factory()->create();

        $this->actingAs($post->user)->post(route('posts.vote', $post), ['type' => 'upvote'])->assertForbidden();
    }

    public function test_top_sort_orders_by_net_votes(): void
    {
        $low = Post::factory()->create(['title' => 'Low score']);
        $high = Post::factory()->create(['title' => 'High score', 'created_at' => now()->subDay()]);
        $high->voters()->attach(User::factory()->count(3)->create()->pluck('id'), ['type' => 'upvote']);

        $this->get(route('posts.index', ['sort' => 'top']))->assertSeeTextInOrder(['High score', 'Low score']);
        $this->get(route('posts.index'))->assertSeeTextInOrder(['Low score', 'High score']);
    }

    public function test_anonymous_post_hides_author_except_for_admin(): void
    {
        $author = User::factory()->create(['first_name' => 'Secret', 'last_name' => 'Writer']);
        $post = Post::factory()->anonymous()->for($author)->create();

        $this->get(route('posts.show', $post))->assertSeeText('Anonymous')->assertDontSeeText('Secret Writer');
        $this->get(route('users.show', $author))->assertDontSeeText($post->title);
        $this->actingAs(User::factory()->admin()->create())
            ->get(route('posts.show', $post))->assertSeeText('Secret Writer');
    }

    public function test_comment_create_edit_and_delete_permissions(): void
    {
        $post = Post::factory()->create();
        $commenter = User::factory()->create();

        $this->actingAs($commenter)->post(route('posts.comments.store', $post), ['content' => 'Nice post!']);
        $comment = Comment::firstWhere('content', 'Nice post!');
        $this->assertSame($commenter->id, $comment->user_id);
        $this->assertSame(1, $post->user->notifications()->count());

        $other = User::factory()->create();
        $this->actingAs($other)->put(route('comments.update', $comment), ['content' => 'Hacked'])->assertForbidden();
        $this->actingAs($commenter)->put(route('comments.update', $comment), ['content' => 'Nice post, edited!'])->assertRedirect();
        $this->assertSame('Nice post, edited!', $comment->fresh()->content);

        $this->actingAs($other)->delete(route('comments.destroy', $comment))->assertForbidden();
        $this->actingAs($commenter)->delete(route('comments.destroy', $comment))->assertRedirect();
        $this->assertModelMissing($comment);
    }

    public function test_program_page_lists_posts_through_users(): void
    {
        $program = Program::factory()->create();
        $member = User::factory()->for($program)->create();
        Post::factory()->for($member)->create(['title' => 'From a member']);
        Post::factory()->create(['title' => 'From elsewhere']);

        $this->get(route('programs.show', $program))
            ->assertOk()
            ->assertSeeText('From a member')
            ->assertDontSeeText('From elsewhere');
    }

    public function test_list_pages_run_the_same_number_of_queries_for_more_rows(): void
    {
        $viewer = User::factory()->create();
        $program = Program::factory()->create();

        $count = function (string $url) use ($viewer) {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->actingAs($viewer)->get($url)->assertOk();

            return count(DB::getQueryLog());
        };

        $make = fn (int $n) => Post::factory()->count($n)
            ->for(User::factory()->for($program))
            ->hasComments(2)
            ->create()
            ->each(fn (Post $p) => $p->syncTags(['Exam', 'Tag '.$p->id], $viewer));

        $make(2);
        $board = $count(route('posts.index'));
        $programPage = $count(route('programs.show', $program));

        $make(8);
        $this->assertSame($board, $count(route('posts.index')));
        $this->assertSame($programPage, $count(route('programs.show', $program)));
    }
}
