<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_public_board_renders_the_blade_shell(): void
    {
        $this->withoutVite();

        $response = $this->get(route('home'));

        $response->assertOk()
            ->assertViewIs('welcome')
            ->assertSeeText('SIT Sandbox')
            ->assertSeeText('The public board')
            ->assertSeeText('The board is getting ready');
    }
}
