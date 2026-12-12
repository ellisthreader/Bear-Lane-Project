<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Storage;
use App\Models\User;
use App\Observers\UserObserver;
use App\Services\UnsplashService;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Bind UnsplashService for dependency injection
        $this->app->singleton(UnsplashService::class, function ($app) {
            return new UnsplashService();
        });
    }

    public function boot(): void
    {
        \Illuminate\Support\Facades\Event::listen(\Illuminate\Mail\Events\MessageSent::class, function ($event) {
            if (empty($event->data['eventKey'])) {
                return;
            }
            $message = $event->sent->getSymfonySentMessage()->getOriginalMessage();
            \Illuminate\Support\Facades\Log::info('Owner notification sent', [
                'event_key' => $event->data['eventKey'],
                'provider_id' => $message->getHeaders()->get('X-Resend-Email-ID')?->getBodyAsString(),
            ]);
        });

        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }

        VerifyEmail::createUrlUsing(function (object $notifiable): string {
            $relativeSignedPath = URL::temporarySignedRoute(
                'verification.verify',
                now()->addMinutes((int) config('auth.verification.expire', 60)),
                [
                    'id' => $notifiable->getKey(),
                    'hash' => sha1($notifiable->getEmailForVerification()),
                ],
                absolute: false
            );

            $appUrl = rtrim((string) config('app.frontend_url', config('app.url', '')), '/');
            if ($appUrl !== '') {
                return $appUrl . $relativeSignedPath;
            }

            return URL::to($relativeSignedPath);
        });

        VerifyEmail::toMailUsing(function (object $notifiable, string $url) {
            return (new MailMessage)
                ->subject('Verify Your Email Address')
                ->view('emails.auth.verify-email', [
                    'name' => method_exists($notifiable, 'getAttribute')
                        ? ($notifiable->getAttribute('name') ?: $notifiable->getAttribute('username') ?: 'there')
                        : 'there',
                    'verificationUrl' => $url,
                    'logoUrl' => asset('images/BLText.png'),
                ]);
        });

        // Prefetch other pages' code for faster navigation, but only once the first page
        // has fully loaded: app.blade.php fires "bl:prefetch" shortly after the splash fades,
        // so these ~300 low-priority requests never queue ahead of homepage images.
        Vite::prefetch(concurrency: 3, event: 'bl:prefetch');

        // Register UserObserver
        User::observe(UserObserver::class);

    }
}
