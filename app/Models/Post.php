<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Post extends Model
{
    use HasFactory, SoftDeletes;

    public const TITLE_MAX = 200;

    public const CONTENT_MAX = 2000;

    public const TAGS_MAX = 5;

    /**
     * user_id, approval_status and is_pinned are not fillable: the author always comes
     * from the logged-in account, and approval/pinning are decided by the server.
     */
    protected $fillable = [
        'title',
        'content',
        'is_anonymous',
    ];

    protected function casts(): array
    {
        return [
            'is_anonymous' => 'boolean',
            'is_pinned' => 'boolean',
        ];
    }

    // ---- Accessors ------------------------------------------------------

    /** BR-01: anonymous posts never show the author's identity. */
    protected function authorName(): Attribute
    {
        return Attribute::get(fn () => $this->is_anonymous
            ? 'Anonymous'
            : $this->user->full_name);
    }

    /** Upvotes minus downvotes. Requires the counts loaded with withVoteCounts(). */
    protected function netVotes(): Attribute
    {
        return Attribute::get(fn () => (int) $this->upvotes_count - (int) $this->downvotes_count);
    }

    /** Collapses runs of whitespace in the title and trims it before saving. */
    protected function title(): Attribute
    {
        return Attribute::set(fn (string $value) => Str::squish($value));
    }

    public function isApproved(): bool
    {
        return $this->approval_status === 'approved';
    }

    // ---- Scopes ---------------------------------------------------------

    /** Approved posts, plus the viewer's own pending posts so they can see them. */
    public function scopeVisibleTo(Builder $query, ?User $user): Builder
    {
        if ($user?->isAdmin()) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($user) {
            $q->where('approval_status', 'approved');

            if ($user) {
                $q->orWhere('user_id', $user->id);
            }
        });
    }

    /** Adds upvotes_count, downvotes_count and comments_count in the same query. */
    public function scopeWithVoteCounts(Builder $query): Builder
    {
        return $query->withCount([
            'voters as upvotes_count' => fn (Builder $q) => $q->where('votes.type', 'upvote'),
            'voters as downvotes_count' => fn (Builder $q) => $q->where('votes.type', 'downvote'),
            'comments',
        ]);
    }

    // ---- Tags -----------------------------------------------------------

    /**
     * Replace this post's tags with the given names. New links record who added them;
     * links that already existed keep their original added_by and date.
     */
    public function syncTags(array $names, User $by): void
    {
        $tagIds = collect($names)
            ->map(fn (string $name) => Tag::findOrCreateByName($name)->id)
            ->unique();

        $existing = $this->tags()->pluck('tags.id');

        $records = $tagIds->mapWithKeys(fn (int $id) => [
            $id => $existing->contains($id) ? [] : ['added_by' => $by->id],
        ]);

        $this->tags()->sync($records->all());
    }

    // ---- Relationships --------------------------------------------------

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(Report::class);
    }

    /** Users who voted on this post, with the vote direction in pivot->type. */
    public function voters(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'votes')
            ->withPivot('type')
            ->withTimestamps();
    }

    /** Tags on this post, with who added each one (pivot->added_by) and when (pivot->created_at). */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class)
            ->withPivot('added_by')
            ->withTimestamps()
            ->orderBy('tags.name');
    }
}
