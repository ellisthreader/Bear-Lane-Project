<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        // Only ever creates the first admin. Once one exists its username, email
        // and password belong to the owner and must never be overwritten.
        if (User::where('is_admin', true)->exists()) {
            return;
        }

        // No password is kept in the code. Without ADMIN_PASSWORD the account gets
        // a random one, and the owner sets theirs with admin:send-handover.
        User::firstOrCreate(
            ['email' => 'admin@admin.com'],
            [
                'name' => 'Mikela',
                'username' => 'MikelaAdmin',
                'password' => Hash::make((string) (env('ADMIN_PASSWORD') ?: Str::random(48))),
                'is_admin' => true,
                'email_verified_at' => now(),
            ]
        );
    }
}
