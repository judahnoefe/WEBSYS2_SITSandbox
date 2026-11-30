<?php

namespace Tests\Feature;

use App\Models\Program;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function registrationData(array $overrides = []): array
    {
        return array_merge([
            'first_name' => 'Ana',
            'last_name' => 'Reyes',
            'email' => 'Ana.Reyes@S.ubaguio.edu',
            'program_id' => Program::factory()->create()->id,
            'password' => 'Secret123!',
            'password_confirmation' => 'Secret123!',
        ], $overrides);
    }

    public function test_register_creates_student_logs_in_and_sends_verification(): void
    {
        Notification::fake();

        $this->post(route('register.store'), $this->registrationData())
            ->assertRedirect(route('verification.notice'));

        $user = User::firstWhere('email', 'ana.reyes@s.ubaguio.edu');
        $this->assertNotNull($user);
        $this->assertSame(User::ROLE_STUDENT, $user->role);
        $this->assertTrue(Hash::check('Secret123!', $user->password));
        $this->assertAuthenticatedAs($user);
        $this->assertFalse($user->hasVerifiedEmail());
        Notification::assertSentTo($user, VerifyEmail::class);

        $this->get(route('posts.index'))->assertSeeText('Ana');
    }

    public function test_educator_domain_gets_educator_role(): void
    {
        $this->post(route('register.store'), $this->registrationData(['email' => 'prof@e.ubaguio.edu']));

        $this->assertSame(User::ROLE_EDUCATOR, User::firstWhere('email', 'prof@e.ubaguio.edu')->role);
    }

    public function test_register_rejects_non_university_email_weak_password_and_role_field(): void
    {
        $this->post(route('register.store'), $this->registrationData(['email' => 'eve@gmail.com']))
            ->assertSessionHasErrors('email');

        $this->post(route('register.store'), $this->registrationData(['email' => 'weak@s.ubaguio.edu', 'password' => 'password', 'password_confirmation' => 'password']))
            ->assertSessionHasErrors('password');

        // A submitted role is ignored.
        $this->post(route('register.store'), $this->registrationData(['email' => 'eve@s.ubaguio.edu', 'role' => 1]));
        $this->assertSame(User::ROLE_STUDENT, User::firstWhere('email', 'eve@s.ubaguio.edu')->role);
    }

    public function test_wrong_password_shows_error_and_keeps_email(): void
    {
        $user = User::factory()->create();

        $this->from(route('login'))
            ->post(route('login.store'), ['email' => $user->email, 'password' => 'wrong'])
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email')
            ->assertSessionHasInput('email', $user->email);
        $this->assertGuest();
    }

    public function test_login_is_rate_limited_after_five_failures(): void
    {
        $user = User::factory()->create();

        foreach (range(1, 5) as $_) {
            $this->post(route('login.store'), ['email' => $user->email, 'password' => 'wrong']);
        }

        // Even the right password is refused while locked out.
        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'Password1!'])
            ->assertSessionHasErrors('email');
        $this->assertStringStartsWith('Too many login attempts.', session('errors')->first('email'));
        $this->assertGuest();
    }

    public function test_login_regenerates_session_and_logout_invalidates_it(): void
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'Password1!'])
            ->assertRedirect(route('posts.index'));
        $this->assertAuthenticatedAs($user);

        $this->post(route('logout'))->assertRedirect(route('posts.index'));
        $this->assertGuest();
    }

    public function test_banned_user_cannot_log_in(): void
    {
        $user = User::factory()->create(['status' => 'banned', 'status_reason' => 'Spam']);

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'Password1!'])
            ->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_expired_suspension_is_lifted_on_login(): void
    {
        $user = User::factory()->create(['status' => 'suspended', 'suspended_until' => now()->subMinute()]);

        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'Password1!']);

        $this->assertAuthenticatedAs($user);
        $this->assertSame('verified', $user->fresh()->status);
    }

    public function test_user_banned_mid_session_is_signed_out(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->get(route('posts.index'))->assertOk();

        $user->forceFill(['status' => 'banned'])->save();

        $this->get(route('posts.index'))->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_unverified_user_cannot_post_until_verified(): void
    {
        $user = User::factory()->unverified()->create();

        $this->actingAs($user)->get(route('posts.create'))->assertRedirect(route('verification.notice'));

        $url = URL::temporarySignedRoute('verification.verify', now()->addHour(), [
            'id' => $user->id,
            'hash' => sha1($user->email),
        ]);
        $this->actingAs($user)->get($url)->assertRedirect(route('posts.index'));

        $this->assertTrue($user->fresh()->hasVerifiedEmail());
        $this->actingAs($user->fresh())->get(route('posts.create'))->assertOk();
    }

    public function test_password_can_be_reset_by_email_link(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->post(route('password.email'), ['email' => $user->email])->assertSessionHas('status');

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $notification) use ($user) {
            $this->get(route('password.reset', ['token' => $notification->token, 'email' => $user->email]))->assertOk();

            $this->post(route('password.update'), [
                'token' => $notification->token,
                'email' => $user->email,
                'password' => 'NewSecret1!',
                'password_confirmation' => 'NewSecret1!',
            ])->assertRedirect(route('login'));

            return true;
        });

        $this->assertTrue(Hash::check('NewSecret1!', $user->fresh()->password));
    }
}
