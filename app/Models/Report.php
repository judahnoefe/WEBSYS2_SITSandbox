<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Report extends Model
{
    /** Same reasons as the mobile app's ReportModal. */
    public const REASONS = [
        'Harassment or bullying',
        'Hate speech or discrimination',
        'Misinformation or false content',
        'Spam or off-topic',
        'Inappropriate or offensive content',
        'Privacy violation / doxxing',
        'Other',
    ];

    /** post_id, user_id, status and handler fields are set by the controllers. */
    protected $fillable = [
        'reason',
        'details',
    ];

    protected function casts(): array
    {
        return [
            'handled_at' => 'datetime',
        ];
    }

    /** Includes soft-deleted posts so handled reports still show what was removed. */
    public function post(): BelongsTo
    {
        return $this->belongsTo(Post::class)->withTrashed();
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }
}
