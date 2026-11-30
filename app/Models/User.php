<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public const ROLE_ADMIN = 1;

    public const ROLE_EDUCATOR = 2;

    public const ROLE_STUDENT = 3;

    /**
     * role, status and the suspension fields are deliberately NOT fillable,
     * so a user can never change them through a form field.
     */
    protected $fillable = [
        'first_name',
        'last_name',
        'email',
        'password',
        'program_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'suspended_until' => 'datetime',
            'password' => 'hashed',
            'role' => 'integer',
        ];
    }

    /**
     * Role is derived from the institutional email domain,
     * mirroring getRoleFromEmail() in the mobile app.
     */
    public static function roleFromEmail(string $email): ?int
    {
        $email = strtolower($email);

        return match (true) {
            str_ends_with($email, '@s.ubaguio.edu') => self::ROLE_STUDENT,
            str_ends_with($email, '@e.ubaguio.edu') => self::ROLE_EDUCATOR,
            default => null,
        };
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isStudent(): bool
    {
        return $this->role === self::ROLE_STUDENT;
    }

    /** Educators and admins can publish pinned announcements. */
    public function canPublishAnnouncements(): bool
    {
        return in_array($this->role, [self::ROLE_ADMIN, self::ROLE_EDUCATOR], true);
    }

    /** True when the account may sign in and use the site. Ends an expired suspension as a side effect. */
    public function isActive(): bool
    {
        if ($this->status === 'suspended' && $this->suspended_until?->isPast()) {
            $this->forceFill(['status' => 'verified', 'suspended_until' => null, 'status_reason' => null])->save();
        }

        return $this->status === 'verified';
    }

    /** Human-readable reason shown when an inactive account tries to sign in. */
    public function inactiveMessage(): string
    {
        $message = $this->status === 'suspended'
            ? 'This account is suspended until '.$this->suspended_until?->format('M j, Y g:i A').'.'
            : 'This account has been banned.';

        if ($this->status_reason) {
            $message .= ' Reason: '.$this->status_reason;
        }

        return $message;
    }

    // ---- Accessors & mutators -------------------------------------------

    /** "Juan Dela Cruz" */
    protected function fullName(): Attribute
    {
        return Attribute::get(fn () => "{$this->first_name} {$this->last_name}");
    }

    /** "Student", "Educator" or "Admin" */
    protected function roleLabel(): Attribute
    {
        return Attribute::get(fn () => match ($this->role) {
            self::ROLE_ADMIN => 'Admin',
            self::ROLE_EDUCATOR => 'Educator',
            default => 'Student',
        });
    }

    /** Emails are always stored in lowercase so lookups and uniqueness are case-insensitive. */
    protected function email(): Attribute
    {
        return Attribute::set(fn (string $value) => strtolower(trim($value)));
    }

    // ---- Relationships --------------------------------------------------

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(Report::class);
    }

    /** Posts this user has voted on, with the vote direction in pivot->type. */
    public function votedPosts(): BelongsToMany
    {
        return $this->belongsToMany(Post::class, 'votes')
            ->withPivot('type')
            ->withTimestamps();
    }
}
