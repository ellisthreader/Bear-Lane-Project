<?php

namespace App\Console\Commands;

use App\Http\Controllers\Account\AccountSetupController;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class SendAdminHandover extends Command
{
    protected $signature = 'admin:send-handover
        {email : Where to send the handover, and the new admin email address}
        {--admin= : Email of the admin account, if there is more than one}
        {--lock : Replace the current password with a random one first}
        {--keep-email : Leave the admin email as it is, for when the address is on another account}
        {--preview= : Write the email to this file instead of sending it}';

    protected $description = 'Email the owner a one-time link to choose their admin username and password';

    public function handle(): int
    {
        $email = strtolower(trim((string) $this->argument('email')));
        $preview = $this->option('preview');

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('That is not a valid email address.');
            return self::FAILURE;
        }

        if ($preview) {
            file_put_contents($preview, view('emails.total-handover', [
                'setupUrl' => rtrim((string) config('app.url'), '/') . '/account-setup/preview',
                'email' => $email,
                'usernameOnly' => (bool) $this->option('keep-email'),
            ])->render());
            $this->info("Preview written to {$preview}");
            return self::SUCCESS;
        }

        $admins = User::where('is_admin', true)
            ->when($this->option('admin'), fn ($query, $admin) => $query->where('email', $admin))
            ->get();

        if ($admins->count() !== 1) {
            $this->error("Expected one admin account, found {$admins->count()}. Use --admin=<email>.");
            $admins->each(fn (User $u) => $this->line("  #{$u->id} {$u->username} <{$u->email}>"));
            return self::FAILURE;
        }

        $admin = $admins->first();

        $keepEmail = (bool) $this->option('keep-email');
        $loginEmail = $keepEmail ? $admin->email : $email;

        if (! $keepEmail && User::where('email', $email)->whereKeyNot($admin->id)->exists()) {
            $this->error('Another account already uses that email address. Nothing was changed or sent.');
            return self::FAILURE;
        }

        if ($this->option('lock')) {
            $admin->forceFill(['password' => Hash::make(Str::random(48)), 'remember_token' => Str::random(60)])->save();
            $this->info('Old password disabled.');
        }

        $setupUrl = AccountSetupController::linkFor($admin, $loginEmail);

        Mail::send('emails.total-handover', ['setupUrl' => $setupUrl, 'email' => $email, 'usernameOnly' => $keepEmail], function ($message) use ($email) {
            $message->to($email)->subject('Total Handover');
        });

        $this->info("Total Handover sent to {$email} for admin account #{$admin->id}.");

        return self::SUCCESS;
    }
}
