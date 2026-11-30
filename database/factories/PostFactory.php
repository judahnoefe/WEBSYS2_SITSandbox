<?php

namespace Database\Factories;

use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Post>
 */
class PostFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => rtrim(fake()->sentence(6), '.'),
            'content' => fake()->paragraphs(2, true),
            'is_anonymous' => false,
            'approval_status' => 'approved',
        ];
    }

    public function pending(): static
    {
        return $this->state(['approval_status' => 'pending']);
    }

    public function anonymous(): static
    {
        return $this->state(['is_anonymous' => true]);
    }
}
