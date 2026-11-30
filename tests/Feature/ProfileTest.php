<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\Program;
use App\Models\User;
use App\Notifications\ActivityNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_profile_shows_own_posts_including_anonymous(): void
    {
        $user = User::factory()->create();
        Post::factory()->anonymous()->for($user)->create(['title' => 'My secret post']);

        $this->actingAs($user)->get(route('profile.show'))->assertOk()->assertSeeText('My secret post');
    }

    public function test_profile_update_with_unique_ignore_on_email(): void
    {
        $user = User::factory()->create(['email' => 'me@s.ubaguio.edu']);
        $other = User::factory()->create(['email' => 'taken@s.ubaguio.edu']);
        $program = Program::factory()->create();

        // Keeping your own email passes the unique rule.
        $this->actingAs($user)->put(route('profile.update'), [
            'first_name' => 'New', 'last_name' => 'Name', 'email' => 'me@s.ubaguio.edu', 'program_id' => $program->id,
        ])->assertRedirect(route('profile.show'));
        $this->assertSame('New', $user->fresh()->first_name);
        $this->assertTrue($user->fresh()->hasVerifiedEmail());

        // Someone else's email does not.
        $this->actingAs($user)->put(route('profile.update'), [
            'first_name' => 'New', 'last_name' => 'Name', 'email' => $other->email, 'program_id' => $program->id,
        ])->assertSessionHasErrors('email');

        // A student cannot switch to an educator address.
        $this->actingAs($user)->put(route('profile.update'), [
            'first_name' => 'New', 'last_name' => 'Name', 'email' => 'me@e.ubaguio.edu', 'program_id' => $program->id,
        ])->assertSessionHasErrors('email');
    }

    public function test_changing_email_requires_verification_again(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->put(route('profile.update'), [
            'first_name' => $user->first_name, 'last_name' => $user->last_name,
            'email' => 'brand.new@s.ubaguio.edu', 'program_id' => $user->program_id,
        ])->assertRedirect(route('verification.notice'));

        $this->assertFalse($user->fresh()->hasVerifiedEmail());
    }

    public function test_notifications_can_be_opened_and_marked_read(): void
    {
        $user = User::factory()->create();
        $post = Post::factory()->create();
        $user->notify(new ActivityNotification('post_comment', 'Someone commented', route('posts.show', $post)));
        $user->notify(new ActivityNotification('post_comment', 'Another comment'));

        $this->actingAs($user)->get(route('notifications.index'))->assertOk()->assertSeeText('Someone commented');

        $first = $user->notifications()->where('data->message', 'Someone commented')->first();
        $this->actingAs($user)->get(route('notifications.show', $first->id))->assertRedirect(route('posts.show', $post));
        $this->assertSame(1, $user->unreadNotifications()->count());

        $this->actingAs($user)->post(route('notifications.read-all'));
        $this->assertSame(0, $user->unreadNotifications()->count());

        // Someone else's notification cannot be opened.
        $this->actingAs(User::factory()->create())->get(route('notifications.show', $first->id))->assertNotFound();
    }

    public function test_policy_page_loads(): void
    {
        $this->get(route('policy'))->assertOk()->assertSeeText('Community guidelines');
    }
}
