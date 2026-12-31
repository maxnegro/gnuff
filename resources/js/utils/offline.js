import axios from 'axios';

/**
 * Copia dei voti della lista attiva, tenuta nel browser per quando manca la connessione.
 * Le pagine e i file dell'app li conserva invece public/sw.js.
 */
const STORAGE_KEY = 'gnuff-votes';

// Cambia a ogni voto dato qui: una risposta richiesta prima non lo contiene ancora
let revision = 0;
let pending = null;

function read() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch {
        return null;
    }
}

function write(votes) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(votes));
    } catch {
        // Spazio esaurito o memoria bloccata: una copia vecchia mostrerebbe voti sbagliati
        localStorage.removeItem(STORAGE_KEY);
    }
}

/**
 * { listId, savedAt, products }, oppure null se la copia manca o è di un'altra lista.
 */
export function savedVotes(listId) {
    const votes = read();

    return votes && votes.listId === listId ? votes : null;
}

// L'API restituisce al massimo 100 elementi per pagina
export async function fetchAllPages(url) {
    const items = [];
    let currentPage = 1;
    let lastPage = 1;
    do {
        const { data } = await axios.get(currentPage === 1 ? url : `${url}&page=${currentPage}`);
        items.push(...data.data);
        lastPage = data.last_page ?? 1;
        currentPage++;
    } while (currentPage <= lastPage);

    return items;
}

async function loadVotes(listId) {
    const startedAt = revision;
    const ratings = await fetchAllPages(`/api/ratings?per_page=100&list_id=${listId}`);
    const products = ratings
        .filter((rating) => rating.product && rating.rating)
        .map((rating) => ({
            barcode: rating.product.barcode,
            name: rating.product.name,
            image_url: rating.product.image_url,
            rating: rating.rating,
            rating_id: rating.id,
            author_name: rating.author_name,
            rated_at: rating.updated_at,
        }));
    if (startedAt === revision) {
        write({ listId, savedAt: new Date().toISOString(), products });
    }

    return products;
}

/**
 * Scarica i voti della lista e ne aggiorna la copia. Le richieste contemporanee sono una sola.
 */
export function fetchVotes(listId) {
    const key = `${listId}:${revision}`;
    if (pending?.key !== key) {
        const promise = loadVotes(listId).finally(() => {
            if (pending?.promise === promise) {
                pending = null;
            }
        });
        pending = { key, promise };
    }

    return pending.promise;
}

/**
 * Riporta nella copia un voto, un nome o una foto appena salvati sul server.
 */
export function rememberProduct(listId, product) {
    revision++;
    const votes = savedVotes(listId);
    if (votes) {
        const others = votes.products.filter((saved) => saved.barcode !== product.barcode);
        write({ ...votes, products: product.rating ? [product, ...others] : others });
    }
    refreshSavedPages();
}

/**
 * Riscarica tutto. Con `afterChange` non si accontenta di una richiesta già in corso,
 * partita prima della modifica.
 */
export async function refreshOfflineCopy(listId, { afterChange = false } = {}) {
    if (afterChange) {
        revision++;
    }
    refreshSavedPages();
    try {
        await fetchVotes(listId);
    } catch {
        // Resta la copia precedente
    }
}

export function clearOfflineCopy() {
    revision++;
    pending = null;
    localStorage.removeItem(STORAGE_KEY);
    tellServiceWorker('clear');
}

function refreshSavedPages() {
    tellServiceWorker('refresh');
}

function tellServiceWorker(message) {
    navigator.serviceWorker?.ready.then((registration) => registration.active?.postMessage(message));
}
