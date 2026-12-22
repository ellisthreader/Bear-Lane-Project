<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * One-time "choose your own login" page, reached from a signed link in the
 * handover email. The link is tied to the password that was current when it was
 * issued, so it stops working as soon as a new one is saved.
 */
class AccountSetupController extends Controller
{
    public static function linkFor(User $user, string $email, int $days = 7): string
    {
        $path = URL::temporarySignedRoute('account.setup', now()->addDays($days), [
            'user' => $user->id,
            'email' => $email,
            'key' => self::key($user),
        ], absolute: false);

        return rtrim((string) config('app.url'), '/') . $path;
    }

    private static function key(User $user): string
    {
        return substr(hash_hmac('sha256', (string) $user->password, (string) config('app.key')), 0, 32);
    }

    public function show(Request $request, User $user)
    {
        if (! $this->linkIsUsable($request, $user)) {
            return response()->view('account.setup', ['expired' => true], 403);
        }

        return view('account.setup', [
            'expired' => false,
            // Only offered as a sign-in address when saving will actually change to it.
            'email' => $request->query('email') === $user->email ? null : (string) $request->query('email'),
            'action' => $request->getRequestUri(),
        ]);
    }

    public function store(Request $request, User $user)
    {
        if (! $this->linkIsUsable($request, $user)) {
            return response()->view('account.setup', ['expired' => true], 403);
        }

        $email = (string) $request->query('email');

        $data = $request->validate([
            'username' => ['required', 'string', 'regex:/^[A-Za-z0-9._-]{3,30}$/', Rule::unique('users', 'username')->ignore($user->id)],
            'password' => ['required', 'string', 'confirmed', Password::min(10)->letters()->numbers()],
        ], [
            'username.regex' => 'Use 3 to 30 letters, numbers, dots, dashes or underscores (no spaces).',
            'username.unique' => 'That username is taken. Please choose another.',
            'password.confirmed' => 'The two passwords do not match.',
        ]);

        if (User::where('email', $email)->whereKeyNot($user->id)->exists()) {
            return back()->withErrors(['username' => 'This email address is already used by another account. Please reply to the handover email.']);
        }

        $user->forceFill([
            'username' => $data['username'],
            'email' => $email,
            'password' => Hash::make($data['password']),
            'email_verified_at' => $user->email_verified_at ?? now(),
            'remember_token' => Str::random(60),
        ])->save();

        Auth::login($user);
        $request->session()->regenerate();

        return redirect('/admin/dashboard');
    }

    private function linkIsUsable(Request $request, User $user): bool
    {
        return $request->hasValidSignature(false)
            && $user->is_admin
            && hash_equals(self::key($user), (string) $request->query('key'));
    }
}
