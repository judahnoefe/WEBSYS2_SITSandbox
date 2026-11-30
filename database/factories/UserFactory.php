<?php

namespace Database\Factories;

use App\Models\Program;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    /** Default state is a student with an @s.ubaguio.edu address. */
    public function definition(): array
    {
        $first = fake()->firstName();
        $last = fake()->lastName();

        return [
            'first_name' => $first,
            'last_name' => $last,
            'email' => Str::lower(Str::ascii($first.'.'.$last)).fake()->unique()->numberBetween(10, 9999).'@s.ubaguio.edu',
            'program_id' => Program::factory(),
            'role' => User::ROLE_STUDENT,
            'status' => 'verified',
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('Password1!'),
            'remember_token' => Str::random(10),
        ];
    }

    public function unverified(): static
    {
        return $this->state(['email_verified_at' => null]);
    }

    public function educator(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => User::ROLE_EDUCATOR,
            'email' => str_replace('@s.ubaguio.edu', '@e.ubaguio.edu', $attributes['email']),
        ]);
    }

    public function admin(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => User::ROLE_ADMIN,
            'email' => str_replace('@s.ubaguio.edu', '@e.ubaguio.edu', $attributes['email']),
        ]);
    }
}
