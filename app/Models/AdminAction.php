<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Append-only moderation audit log.
 */
class AdminAction extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'action',
        'description',
    ];

    public static function record(User $admin, string $action, string $description): self
    {
        $entry = new self(['action' => $action, 'description' => $description]);
        $entry->admin()->associate($admin);
        $entry->save();

        return $entry;
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_id');
    }
}
