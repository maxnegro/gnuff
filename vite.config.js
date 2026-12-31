import { defineConfig, loadEnv } from 'vite';
import laravel from 'laravel-vite-plugin';
import vue from '@vitejs/plugin-vue';

const { APP_URL } = loadEnv('', process.cwd(), 'APP_URL');

export default defineConfig({
    server: {
        hmr: {
            // Lo stesso host dell'app, così gli asset si caricano anche da un telefono in rete locale
            host: APP_URL ? new URL(APP_URL).hostname : 'localhost',
        },
    },
    plugins: [
        // All'uscita il plugin cancella public/hot: nei test toglierebbe gli asset al server di sviluppo attivo
        !process.env.VITEST && laravel({
            input: 'resources/js/app.js',
            refresh: true,
        }),
        vue({
            template: {
                transformAssetUrls: {
                    base: null,
                    includeAbsolute: false,
                },
            },
        }),
    ],
});
