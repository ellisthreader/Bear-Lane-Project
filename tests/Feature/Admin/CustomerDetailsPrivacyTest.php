<?php

namespace Tests\Feature\Admin;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CustomerDetailsPrivacyTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_page_never_sends_password_hash_or_remember_token(): void
    {
        $admin = User::create([
            'username' => 'owner', 'email' => 'owner@example.com', 'password' => Hash::make('Owner-pass-12'),
            'is_admin' => true, 'email_verified_at' => now(),
        ]);
        $customer = User::create(['username' => 'shopper', 'email' => 'shopper@example.com', 'password' => Hash::make('Shopper-pass-1')]);
        $customer->forceFill(['remember_token' => 'secret-remember-token'])->save();

        $response = $this->actingAs($admin)->get("/admin/users/{$customer->id}")->assertOk();

        $response->assertDontSee('secret-remember-token', false);
        $response->assertDontSee(substr($customer->password, 0, 20), false);
        $response->assertDontSee(str_replace('/', '\/', substr($customer->password, 0, 20)), false);
        $response->assertSee('shopper@example.com', false);
    }
}
