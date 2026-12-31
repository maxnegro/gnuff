<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">

        <title inertia>{{ config('app.name', 'Gnuff') }}</title>

        <!-- PWA related headers -->
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/img/icon-192.png" />
        <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#0f172a" media="(prefers-color-scheme: dark)" />
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="default">
        <link rel="apple-touch-icon" href="/img/icon-512.png" />

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=figtree:400,500,600|baloo-2:600,800&display=swap" rel="stylesheet" />

        <!-- Scripts -->
        @routes
        {{-- Solo app.js, che carica da sé la pagina: Vite può unire una pagina ad altri moduli
             e toglierla dal manifest, e qui la richiesta fallirebbe con un errore 500 --}}
        @vite('resources/js/app.js')
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
