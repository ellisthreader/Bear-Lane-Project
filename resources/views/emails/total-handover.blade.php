@extends('emails.layouts.base')

@php
    $emailTitle = 'Total Handover';
    $emailEyebrow = 'Bear Lane website';
    $emailHeading = 'Total Handover';
    $emailSubheading = 'Your website, your admin login and your code, all in one place.';
    $emailPreheader = 'Choose your own username and password. The link works for 7 days.';
    $repo = 'https://github.com/ellisthreader/Bear-Lane-Project';
    $h2 = 'margin:0 0 6px;font-size:17px;line-height:1.4;font-weight:800;color:#1F1A13;';
    $num = 'display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:13px;background:#C6A75E;color:#FFFFFF;font-size:13px;font-weight:700;margin-right:8px;';
    $card = 'margin:0 0 16px;border:1px solid #EBE2CF;border-radius:14px;';
    $btn = 'display:inline-block;padding:14px 28px;border-radius:10px;font-weight:700;font-size:15px;text-decoration:none;';
@endphp

@section('content')
    <p style="margin:0 0 20px;">Hi Mikela,</p>
    <p style="margin:0 0 24px;">Your Bear Lane website is now yours to manage. There are three things below, and only the first needs doing now. It takes about two minutes.</p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="{{ $card }}"><tr><td style="padding:20px;">
        <h2 style="{{ $h2 }}"><span style="{{ $num }}">1</span>Choose your login</h2>
        <p style="margin:0 0 16px;">Press the button, pick a username and a password that only you know, then press <strong>Save my login</strong>.</p>
        <p style="margin:0 0 14px;text-align:center;"><a href="{{ $setupUrl }}" style="{{ $btn }}background:#1F1A13;color:#FFFFFF;">Set up my login</a></p>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#7A6640;">This private link works once and expires in 7 days. Please do not forward this email.</p>
    </td></tr></table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="{{ $card }}"><tr><td style="padding:20px;">
        <h2 style="{{ $h2 }}"><span style="{{ $num }}">2</span>Signing in from now on</h2>
        <p style="margin:0 0 10px;">Go to <a href="{{ url('/login') }}" style="color:#8A6D2B;font-weight:700;">{{ preg_replace('#^https?://#', '', url('/login')) }}</a> and enter your username{{ $usernameOnly ? '' : ' (or ' . $email . ')' }} and your password. You will land on your admin dashboard.</p>
        @if ($usernameOnly)
            <p style="margin:0 0 10px;padding:10px 12px;background:#FFF8E6;border-radius:8px;"><strong>Use your new username, not your email address.</strong> {{ $email }} already belongs to your separate shopper account, which has not been changed.</p>
        @endif
        <p style="margin:0;"><strong>To change them later:</strong> open <a href="{{ url('/profile') }}" style="color:#8A6D2B;font-weight:700;">your account page</a>. Use <strong>Change password</strong> for your password, or <strong>Edit Profile</strong> for your username.</p>
    </td></tr></table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="{{ $card }}"><tr><td style="padding:20px;">
        <h2 style="{{ $h2 }}"><span style="{{ $num }}">3</span>Your website code</h2>
        <p style="margin:0 0 16px;">All the code behind the website is kept on GitHub. You do not need it for day-to-day use; it is there for you or any developer you hire.</p>
        <p style="margin:0 0 10px;text-align:center;"><a href="{{ $repo }}" style="{{ $btn }}border:2px solid #C6A75E;color:#6B5A34;">View the code on GitHub</a></p>
        <p style="margin:0;font-size:13px;text-align:center;word-break:break-all;"><a href="{{ $repo }}" style="color:#8A6D2B;">{{ $repo }}</a></p>
    </td></tr></table>

    <p style="margin:20px 0 0;">If the link has expired or anything looks wrong, just reply to this email and we will help.</p>
@endsection
