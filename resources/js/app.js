import '../css/app.css';
import './bootstrap';

import { createInertiaApp, router } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createApp, h } from 'vue';
import { ZiggyVue } from '../../vendor/tightenco/ziggy';
import { clearOfflineCopy } from './utils/offline';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

const syncSystemTheme = () => {
    if (typeof window === 'undefined') {
        return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyColorScheme = (event) => {
        document.documentElement.style.colorScheme = event.matches ? 'dark' : 'light';
    };

    applyColorScheme(media);
    media.addEventListener('change', applyColorScheme);
};

syncSystemTheme();

// La copia di una pagina non conosce i parametri dell'indirizzo, come ?search=
const root = document.getElementById('app');
const initialPage = JSON.parse(root.dataset.page);
if (initialPage.url === window.location.pathname) {
    initialPage.url += window.location.search;
}
root.dataset.page = JSON.stringify(initialPage);

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.vue`,
            import.meta.glob('./Pages/**/*.vue'),
        ),
    setup({ el, App, props, plugin }) {
        return createApp({ render: () => h(App, props) })
            .use(plugin)
            .use(ZiggyVue)
            .mount(el);
    },
    progress: {
        color: '#4B5563',
    },
});

// Chi non ha fatto l'accesso non deve trovare i dati di chi l'ha usata prima
router.on('navigate', ({ detail }) => {
    if (!detail.page.props.auth?.user) {
        clearOfflineCopy();
    }
});

if ('serviceWorker' in navigator) {
    if (import.meta.env.DEV) {
        // I file di Vite non si possono conservare: una copia salvata da una build confonderebbe
        navigator.serviceWorker.getRegistrations().then((registrations) => registrations.forEach((registration) => registration.unregister()));
    } else {
        navigator.serviceWorker.register('/sw.js').catch((error) => console.error('Service worker registration failed:', error));
    }
}
