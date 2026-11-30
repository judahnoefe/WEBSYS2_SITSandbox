<?php

namespace App\Http\Requests;

use App\Models\User;

/**
 * Editing a post uses the same rules as creating one.
 * Ownership is checked in PostController::update().
 */
class UpdatePostRequest extends StorePostRequest
{
    /** When an admin edits someone else's post, the anonymous rule follows the original author. */
    protected function author(): User
    {
        return $this->route('post')->loadMissing('user')->user;
    }
}
