<?php

namespace App\Http\Requests;

/**
 * Same rules as adding a comment. Ownership is checked in CommentController::update().
 */
class UpdateCommentRequest extends StoreCommentRequest {}
