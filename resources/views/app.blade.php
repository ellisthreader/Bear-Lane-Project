<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title inertia>{{ config('app.name', 'Laravel') }}</title>

    <!-- CSRF Token -->
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="turnstile-site-key" content="{{ (string) config('services.recaptcha.site_key', '') }}">
    <meta name="turnstile-provider" content="{{ (string) config('services.recaptcha.provider', '') }}">
    <meta name="recaptcha-site-key" content="{{ (string) config('services.recaptcha.site_key', '') }}">
    <meta name="recaptcha-provider" content="{{ (string) config('services.recaptcha.provider', '') }}">
    <link rel="preconnect" href="https://challenges.cloudflare.com">

    @inertiaHead

    @php
        $splashLogo = data_get($page ?? [], 'props.storeSettings.design.images.nav_logo_url');
        $splashLogo = is_string($splashLogo) && $splashLogo !== '' ? $splashLogo : '/images/BLText.webp';
    @endphp
    <link rel="preload" as="image" href="{{ $splashLogo }}">
    {{-- First-load splash: plain HTML/CSS so it paints before the JS bundle arrives. --}}
    <style>
        html.bl-loading, html.bl-loading body { overflow: hidden; }
        #bl-splash {
            position: fixed; inset: 0; z-index: 2147483000;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            background: #fff; transition: opacity .45s ease, visibility .45s ease;
        }
        #bl-splash.bl-splash--out { opacity: 0; visibility: hidden; pointer-events: none; }
        #bl-splash .bl-splash__inner {
            display: flex; flex-direction: column; align-items: center;
            opacity: 0; animation: bl-splash-in .5s ease .15s forwards;
        }
        #bl-splash img { width: min(240px, 62vw); height: auto; aspect-ratio: auto 440 / 168; object-fit: contain; display: block; opacity: 0; transition: opacity .35s ease; }
        #bl-splash img.is-ready { opacity: 1; }
        #bl-splash .bl-splash__bar {
            position: relative; overflow: hidden; margin-top: 28px;
            width: 132px; height: 2px; border-radius: 2px; background: #EFE8D8;
        }
        #bl-splash .bl-splash__bar::after {
            content: ""; position: absolute; inset: 0 auto 0 0; width: 40%;
            border-radius: 2px; background: linear-gradient(90deg, #E9D49A, #C9A24D, #8F6B1F);
            animation: bl-splash-slide 1.15s cubic-bezier(.65, 0, .35, 1) infinite;
        }
        @keyframes bl-splash-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes bl-splash-slide { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
        @media (prefers-reduced-motion: reduce) {
            #bl-splash .bl-splash__inner { animation: none; opacity: 1; }
            #bl-splash .bl-splash__bar::after { animation-duration: 2.4s; }
        }
    </style>
    <noscript><style>#bl-splash { display: none !important; } html.bl-loading, html.bl-loading body { overflow: auto; }</style></noscript>
    <script>
        // Skip the splash inside the admin's design-preview iframe.
        if (window.parent === window) document.documentElement.classList.add('bl-loading');
    </script>
</head>
<body class="antialiased">
    <div id="bl-splash" role="status" aria-live="polite" aria-label="Loading Bear Lane">
        <div class="bl-splash__inner">
            <img src="{{ $splashLogo }}" alt="Bear Lane" width="440" height="168" fetchpriority="high" onload="this.classList.add('is-ready')">
            <div class="bl-splash__bar" aria-hidden="true"></div>
        </div>
    </div>

    {{-- App styles, scripts and routes come after the splash so it can paint before they download.
         The app module still waits for all of them (deferred scripts wait for preceding stylesheets). --}}
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @routes

    <!-- Inertia root -->
    @inertia

    <script>
        (function () {
            var splash = document.getElementById('bl-splash');
            var root = document.documentElement;
            if (!splash) return;
            var done = false;
            function hide() {
                if (done) return;
                done = true;
                splash.classList.add('bl-splash--out');
                root.classList.remove('bl-loading');
                setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 500);
                // Start prefetching other pages (AppServiceProvider) once this page has settled.
                setTimeout(function () { window.dispatchEvent(new Event('bl:prefetch')); }, 2500);
            }
            if (window.parent !== window) { hide(); return; }

            // Never hold a visitor here more than 8s after they opened the page, whatever
            // fails to load (performance.now() counts from the start of navigation).
            var elapsed = window.performance && performance.now ? performance.now() : 0;
            setTimeout(hide, Math.max(0, 8000 - elapsed));

            var app = document.getElementById('app');

            function whenAppMounted(cb) {
                if (!app || app.children.length) return cb();
                var mo = new MutationObserver(function () {
                    if (app.children.length) { mo.disconnect(); cb(); }
                });
                mo.observe(app, { childList: true });
            }

            // Below-the-fold sections render right after first paint (see DeferredRender);
            // wait until none of them is still showing a loading placeholder.
            function whenSectionsRendered(cb) {
                var started = Date.now();
                (function check() {
                    var pending = app && app.querySelector('[data-deferred-pending], [data-section-loading]');
                    if (!pending || Date.now() - started > 4000) return cb();
                    setTimeout(check, 80);
                })();
            }

            // Then wait for every image meant to load now (eager ones, and lazy ones on screen), plus web fonts.
            function whenImagesReady(cb) {
                var pending = 0, finished = false;
                function finish() { if (!finished) { finished = true; cb(); } }
                function settle() { pending -= 1; if (pending <= 0) finish(); }
                var fold = window.innerHeight || 800;
                var imgs = app ? app.querySelectorAll('img') : [];
                for (var i = 0; i < imgs.length; i++) {
                    var img = imgs[i];
                    if (img.complete || !img.getAttribute('src')) continue;
                    // Lazy images only count when they are actually shown on the first screen;
                    // hidden ones (e.g. a mobile-only copy) never load, so waiting would stall.
                    if (img.getAttribute('loading') === 'lazy') {
                        var r = img.getBoundingClientRect();
                        if (r.width === 0 || r.height === 0 || r.top >= fold || r.bottom <= 0) continue;
                    }
                    pending += 1;
                    img.addEventListener('load', settle, { once: true });
                    img.addEventListener('error', settle, { once: true });
                }
                if (document.fonts && document.fonts.ready) {
                    pending += 1;
                    document.fonts.ready.then(settle, settle);
                }
                if (pending === 0) finish();
            }

            whenAppMounted(function () {
                requestAnimationFrame(function () {
                    whenSectionsRendered(function () {
                        // One more frame so freshly rendered sections have requested their images.
                        requestAnimationFrame(function () { whenImagesReady(hide); });
                    });
                });
            });
        })();
    </script>

    {{-- Loaded the same blocking way as before (recaptcha.ts calls turnstile.ready(), which must not be async/defer). --}}
    <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"></script>

    <!-- ✅ Keep this — now deferred so it loads after DOM/Vite -->
    <script defer>
        window.csrfToken = document.querySelector('meta[name="csrf-token"]').getAttribute('content');
    </script>
</body>
</html>
