<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('posts', function (Blueprint $table) {
            $table->id();
            // Removing a user account removes the posts they wrote.
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 200);
            $table->text('content');
            $table->boolean('is_anonymous')->default(false);
            // pending | approved — student posts wait for an admin, educator/admin posts are approved immediately.
            $table->string('approval_status', 20)->default('pending')->index();
            // BR-07: announcements are pinned to the top of the board.
            $table->boolean('is_pinned')->default(false)->index();
            $table->timestamps();
            // BR-06: deleted posts are soft-deleted for audit purposes.
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('posts');
    }
};
