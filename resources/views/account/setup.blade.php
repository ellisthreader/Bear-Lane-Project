<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta name="referrer" content="no-referrer">
    <title>Set up your login · Bear Lane</title>
    <style>
        * { box-sizing: border-box; }
        body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px 16px; background: #F4EFE4; color: #1F1A13; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
        main { width: 100%; max-width: 440px; background: #fff; border: 1px solid #EBE2CF; border-top: 6px solid #C6A75E; border-radius: 20px; padding: 32px 28px; }
        h1 { margin: 0 0 8px; font-size: 26px; }
        p { margin: 0 0 20px; line-height: 1.6; color: #6B5A34; }
        label { display: block; margin: 0 0 6px; font-size: 14px; font-weight: 700; }
        input[type=text], input[type=password] { width: 100%; padding: 12px; font-size: 16px; border: 1px solid #D7BE84; border-radius: 10px; }
        input:focus-visible, button:focus-visible { outline: 3px solid #8A6D2B; outline-offset: 2px; }
        .field { margin-bottom: 18px; }
        .hint { margin: 6px 0 0; font-size: 13px; }
        .error { margin: 6px 0 0; font-size: 13px; color: #B42318; }
        .show { display: flex; align-items: center; gap: 8px; margin-bottom: 20px; font-size: 14px; font-weight: 400; }
        button { width: 100%; padding: 14px; border: 0; border-radius: 10px; background: #1F1A13; color: #fff; font-size: 16px; font-weight: 700; cursor: pointer; }
    </style>
</head>
<body>
<main>
    @if ($expired)
        <h1>This link has ended</h1>
        <p>It has already been used or has expired. If you have saved your login, <a href="/login">sign in here</a>. Otherwise, reply to your handover email for a new link.</p>
    @else
        <h1>Set up your login</h1>
        <p>Choose the username and password you will use to manage Bear Lane.@if ($email) You can also sign in with <strong>{{ $email }}</strong>.@endif</p>
        <form method="post" action="{{ $action }}">
            @csrf
            <div class="field">
                <label for="username">Username</label>
                <input id="username" name="username" type="text" value="{{ old('username') }}" autocomplete="username" autocapitalize="none" required>
                @error('username') <p class="error">{{ $message }}</p> @enderror
            </div>
            <div class="field">
                <label for="password">New password</label>
                <input id="password" name="password" type="password" autocomplete="new-password" required>
                <p class="hint">At least 10 characters, with letters and numbers.</p>
                @error('password') <p class="error">{{ $message }}</p> @enderror
            </div>
            <div class="field">
                <label for="password_confirmation">Type it again</label>
                <input id="password_confirmation" name="password_confirmation" type="password" autocomplete="new-password" required>
            </div>
            <label class="show"><input type="checkbox" onchange="for (const id of ['password', 'password_confirmation']) document.getElementById(id).type = this.checked ? 'text' : 'password'"> Show passwords</label>
            <button type="submit">Save my login</button>
        </form>
    @endif
</main>
</body>
</html>
