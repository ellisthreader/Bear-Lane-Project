<?php

namespace Tests\Feature\Account;

use App\Http\Controllers\Account\AccountSetupController;
use App\Models\User;
use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccountHandoverTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::create([
            'name' => 'Mikela', 'username' => 'MikelaAdmin', 'email' => 'admin@admin.com',
            'password' => Hash::make('Old-password-1'), 'is_admin' => true, 'email_verified_at' => now(),
        ]);
    }

    private function path(string $url): string
    {
        return substr($url, strlen(rtrim((string) config('app.url'), '/')));
    }

    public function test_setup_link_saves_the_login_and_only_works_once(): void
    {
        $admin = $this->admin();
        $link = $this->path(AccountSetupController::linkFor($admin, 'owner@example.com'));

        $this->get($link)->assertOk()->assertSee('Set up your login');
        $this->post($link, ['username' => 'mikela', 'password' => 'brand-new-pass-9', 'password_confirmation' => 'brand-new-pass-9'])
            ->assertRedirect('/admin/dashboard');

        $admin->refresh();
        $this->assertSame('mikela', $admin->username);
        $this->assertSame('owner@example.com', $admin->email);
        $this->assertTrue(Hash::check('brand-new-pass-9', $admin->password));
        $this->assertSame(1, User::count());

        auth()->logout();
        $this->get($link)->assertForbidden()->assertSee('This link has ended');
    }

    public function test_tampered_or_expired_links_are_refused(): void
    {
        $admin = $this->admin();
        $link = $this->path(AccountSetupController::linkFor($admin, 'owner@example.com'));

        $this->get(str_replace('owner%40', 'thief%40', $link))->assertForbidden();
        $this->travel(8)->days();
        $this->get($link)->assertForbidden();
    }

    public function test_keep_email_leaves_both_accounts_addresses_alone(): void
    {
        $admin = $this->admin();
        $shopper = User::create(['username' => 'kela', 'email' => 'owner@example.com', 'password' => Hash::make('Shopper-pass-1')]);
        \Illuminate\Support\Facades\Mail::fake();

        $this->artisan('admin:send-handover', ['email' => 'owner@example.com'])->assertFailed();
        $this->artisan('admin:send-handover', ['email' => 'owner@example.com', '--keep-email' => true])->assertSuccessful();

        $link = $this->path(AccountSetupController::linkFor($admin, $admin->email));
        $this->get($link)->assertOk()->assertDontSee('You can also sign in with');
        $this->post($link, ['username' => 'mikela', 'password' => 'brand-new-pass-9', 'password_confirmation' => 'brand-new-pass-9'])
            ->assertRedirect('/admin/dashboard');

        $this->assertSame('admin@admin.com', $admin->refresh()->email);
        $this->assertSame('owner@example.com', $shopper->refresh()->email);
        $this->assertSame('kela', $shopper->username);
    }

    public function test_signed_in_user_can_change_their_password(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->put('/account/password', [
            'current_password' => 'wrong', 'password' => 'brand-new-pass-9', 'password_confirmation' => 'brand-new-pass-9',
        ])->assertSessionHasErrors('current_password');

        $this->actingAs($admin)->put('/account/password', [
            'current_password' => 'Old-password-1', 'password' => 'brand-new-pass-9', 'password_confirmation' => 'brand-new-pass-9',
        ])->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check('brand-new-pass-9', $admin->refresh()->password));
    }

    public function test_seeder_never_touches_an_existing_admin(): void
    {
        $admin = $this->admin();
        $admin->update(['email' => 'owner@example.com', 'username' => 'mikela']);
        $hash = $admin->password;

        (new AdminUserSeeder)->run();

        $this->assertSame(1, User::count());
        $this->assertSame($hash, $admin->refresh()->password);
        $this->assertSame('mikela', $admin->username);
    }
}
