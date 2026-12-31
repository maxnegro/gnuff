/**
 * Fa aprire Home, Scanner e Prodotti anche senza connessione.
 * I voti li conserva la pagina: vedi resources/js/utils/offline.js.
 */
const PAGES = ["/dashboard", "/scanner", "/products"];
const IMAGES = [
    "/img/mascot-cutout.webp",
    "/img/mascot-gnuf.webp",
    "/img/mascot-ok.webp",
    "/img/mascot-meh.webp",
    "/img/mascot-bleah.webp",
    "/img/gnuff-placeholder-192.png",
];

const PAGES_CACHE = "gnuff-pages";
const BUILD_CACHE = "gnuff-build";
const IMAGES_CACHE = "gnuff-images";
const FONTS_CACHE = "gnuff-fonts";

// Con poca linea una richiesta può restare appesa a lungo: oltre questo tempo si usa la copia
const NETWORK_TIMEOUT_MS = 4000;
// Dopo un'attesa a vuoto, la pagina che segue usa subito la copia
const SKIP_NETWORK_MS = 5000;
let skipNetworkUntil = 0;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// In fila, così una copia iniziata prima dell'uscita non ricompare dopo
let queue = Promise.resolve();
self.addEventListener("message", (event) => {
    const task = { refresh: refreshCopy, clear: () => caches.delete(PAGES_CACHE) }[event.data];
    if (task) {
        queue = queue.then(task).catch(() => {}); // Resta la copia precedente
        event.waitUntil(queue);
    }
});

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") {
        return;
    }

    const url = new URL(request.url);
    if (url.hostname === "fonts.bunny.net") {
        event.respondWith(cacheFirst(new Request(url, { mode: "cors", credentials: "omit" }), FONTS_CACHE));
    } else if (url.origin !== self.location.origin) {
        return;
    } else if (url.pathname.startsWith("/build/assets/")) {
        event.respondWith(cacheFirst(request, BUILD_CACHE));
    } else if (url.pathname.startsWith("/img/") || url.pathname.startsWith("/storage/")) {
        event.respondWith(cacheThenUpdate(event));
    } else if (request.mode === "navigate" && (url.pathname === "/" || PAGES.includes(url.pathname))) {
        event.respondWith(openPage(request, url));
    } else if (
        PAGES.includes(url.pathname) &&
        request.headers.has("X-Inertia") &&
        !request.headers.has("X-Inertia-Partial-Data")
    ) {
        event.respondWith(visitPage(request, url));
    }
});

async function openPage(request, url) {
    // L'app installata si apre su "/", che porta alla Home
    const copy = await savedPage(url.pathname === "/" ? "/dashboard" : url.pathname);
    if (!copy) {
        return fetch(request);
    }
    const useCopy = () => (url.pathname === "/" ? Response.redirect("/dashboard") : copy);
    if (Date.now() < skipNetworkUntil) {
        return useCopy();
    }

    return fetchInTime(request).catch(useCopy);
}

/**
 * Passando da una pagina all'altra Inertia chiede solo i dati. Senza connessione le si dice
 * di caricare la pagina intera, che poi arriva dalla copia.
 */
async function visitPage(request, url) {
    if (!(await savedPage(url.pathname))) {
        return fetch(request);
    }

    return fetchInTime(request).catch(
        () => new Response("", { status: 409, headers: { "X-Inertia-Location": url.href } })
    );
}

async function savedPage(path) {
    const cache = await caches.open(PAGES_CACHE);

    return cache.match(path, { ignoreVary: true });
}

async function fetchInTime(request) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), NETWORK_TIMEOUT_MS);
    });
    try {
        return await Promise.race([fetch(request), timeout]);
    } catch (error) {
        skipNetworkUntil = Date.now() + SKIP_NETWORK_MS;
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const copy = await cache.match(request, { ignoreVary: true });
    if (copy) {
        return copy;
    }

    const response = await fetch(request);
    if (response.ok) {
        await cache.put(request, response.clone());
    }

    return response;
}

async function cacheThenUpdate(event) {
    const cache = await caches.open(IMAGES_CACHE);
    const copy = await cache.match(event.request, { ignoreVary: true });
    const update = fetch(event.request).then(async (response) => {
        if (response.status === 200) {
            await cache.put(event.request, response.clone());
        }

        return response;
    });
    if (!copy) {
        return update;
    }
    event.waitUntil(update.catch(() => {}));

    return copy;
}

/**
 * Pagine e file della build vanno insieme: la copia cambia solo se si scarica tutto.
 */
async function refreshCopy() {
    const pages = await Promise.all(PAGES.map((path) => fetch(path, { cache: "no-store", headers: { Purpose: "prefetch" } })));
    if (pages.some((page) => page.redirected)) {
        // Accesso scaduto
        await caches.delete(PAGES_CACHE);
        return;
    }
    if (!pages.every((page) => page.ok)) {
        return;
    }

    const manifest = await (await fetch("/build/manifest.json", { cache: "no-cache" })).json();
    const files = new Set(
        Object.values(manifest).flatMap(({ file, css = [], assets = [] }) => [file, ...css, ...assets].map((name) => `/build/${name}`))
    );
    const build = await caches.open(BUILD_CACHE);
    await addMissing(build, [...files]);
    await addMissing(await caches.open(IMAGES_CACHE), IMAGES);

    const cache = await caches.open(PAGES_CACHE);
    await Promise.all(PAGES.map((path, index) => cache.put(path, pages[index])));

    // I file delle versioni precedenti non servono più a nessuna pagina salvata
    const saved = await build.keys();
    await Promise.all(saved.filter(({ url }) => !files.has(new URL(url).pathname)).map((request) => build.delete(request)));
}

async function addMissing(cache, paths) {
    const missing = await Promise.all(paths.map(async (path) => ((await cache.match(path, { ignoreVary: true })) ? null : path)));

    await cache.addAll(missing.filter(Boolean));
}
