<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Str;

class Tag extends Model
{
    public const NAME_MAX = 30;

    protected $fillable = [
        'name',
        'slug',
    ];

    /** Look up a tag by its slug so "Exam", "exam" and "#exam" are the same tag. */
    public static function findOrCreateByName(string $name): self
    {
        $name = Str::squish(ltrim($name, '#'));

        return static::firstOrCreate(['slug' => Str::slug($name)], ['name' => $name]);
    }

    /** Route model binding uses the slug: /?tag=enrollment */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function posts(): BelongsToMany
    {
        return $this->belongsToMany(Post::class)
            ->withPivot('added_by')
            ->withTimestamps();
    }
}
