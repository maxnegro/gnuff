<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Head, Link, usePage } from '@inertiajs/vue3';
import AppIcon from '@/Components/AppIcon.vue';
import Dropdown from '@/Components/Dropdown.vue';
import ProductResult from '@/Components/ProductResult.vue';
import ProductRow from '@/Components/ProductRow.vue';
import ProductSearchField from '@/Components/ProductSearchField.vue';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import { useToast } from '@/composables/useToast';
import { formatDate } from '@/utils/dates';
import { isBarcodeLike } from '@/utils/ean';
import { fetchAllPages, fetchVotes, savedVotes } from '@/utils/offline';
import { RATINGS, UNRATED } from '@/utils/ratings';

defineOptions({ layout: AuthenticatedLayout });

const FILTERS = [
    { value: 'all', label: 'Tutti' },
    ...RATINGS,
    { value: 'unrated', label: 'Senza voto' },
];

const byName = (a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'it');
const ratingPosition = (product) => RATINGS.findIndex((rating) => rating.value === product.rating);
const SORTS = [
    { value: 'name', label: 'Nome', compare: byName },
    { value: 'recent', label: 'Voti più recenti', compare: (a, b) => (b.rated_at ?? '').localeCompare(a.rated_at ?? '') || byName(a, b) },
    { value: 'rating', label: 'Voto', compare: (a, b) => ratingPosition(a) - ratingPosition(b) || byName(a, b) },
];

const { show: showNotification } = useToast();
const page = usePage();
const activeListId = computed(() => page.props.active_list?.id ?? null);

const search = ref(new URLSearchParams(page.url?.split('?')[1]).get('search') ?? '');
const filter = ref('all');
const sort = ref('name');
const ratedProducts = ref([]);
const catalogue = ref(null); // Tutti i prodotti: serve solo per quelli senza voto
const loading = ref(false);
const savedAt = ref(null); // Valorizzato se si vedono i voti salvati, perché il server non risponde
const showResult = ref(false);
const selectedProduct = ref(null);
let request = 0;

async function fetchProducts() {
    const current = ++request;
    const listId = activeListId.value;
    if (!listId) {
        ratedProducts.value = [];
        return;
    }

    const saved = savedVotes(listId);
    if (saved) {
        ratedProducts.value = saved.products;
    }

    loading.value = true;
    try {
        const [rated, products] = await Promise.all([
            fetchVotes(listId),
            filter.value === 'unrated' ? fetchAllPages('/api/products?per_page=100') : null,
        ]);
        // Nel frattempo può essere cambiata la lista o il filtro
        if (current !== request) {
            return;
        }
        ratedProducts.value = rated;
        savedAt.value = null;
        catalogue.value = products;
    } catch (error) {
        if (current === request) {
            console.error('Errore in fetchProducts:', error);
            savedAt.value = saved?.savedAt ?? null;
            if (!saved || filter.value === 'unrated') {
                showNotification('Impossibile caricare i prodotti. Riprova.', 'error');
            }
        }
    } finally {
        if (current === request) {
            loading.value = false;
        }
    }
}

const visibleProducts = computed(() => {
    let products = ratedProducts.value;
    if (filter.value === 'unrated') {
        const ratedBarcodes = new Set(products.map((product) => product.barcode));
        products = (catalogue.value ?? []).filter((product) => !ratedBarcodes.has(product.barcode));
    } else if (filter.value !== 'all') {
        products = products.filter((product) => product.rating === filter.value);
    }

    const query = search.value.trim().toLowerCase();
    if (query) {
        products = products.filter((product) => product.name?.toLowerCase().includes(query) || product.barcode?.includes(query));
    }

    return [...products].sort(SORTS.find((option) => option.value === sort.value).compare);
});

// Che cosa dire quando non c'è niente da elencare
const emptyMessage = computed(() => {
    const query = search.value.trim();
    if (/^\d+$/.test(query)) {
        return { title: 'È un codice?', text: 'Scrivi tutte le cifre sotto le barre e te lo cerco.' };
    }
    if (filter.value !== 'all') {
        return { title: 'Qui non c\'è niente', text: 'Prova con un altro filtro.' };
    }
    if (query) {
        return { title: UNRATED.title, text: `Non trovo “${query}” tra i tuoi voti.` };
    }

    return { title: 'Si comincia!', text: 'Inquadra un prodotto e dagli un voto: la prossima volta te lo ricordo io.' };
});

function openProduct(product) {
    selectedProduct.value = product;
    showResult.value = true;
}

// Il campo si svuota: il codice torna solo se va corretto
function openBarcode(barcode) {
    search.value = '';
    openProduct({ barcode });
}

watch(activeListId, fetchProducts);
watch(filter, (value) => {
    if (value === 'unrated' && !catalogue.value) {
        fetchProducts();
    }
});

// Tornata la connessione, i voti salvati lasciano il posto a quelli aggiornati
onMounted(() => window.addEventListener('online', fetchProducts));
onBeforeUnmount(() => window.removeEventListener('online', fetchProducts));

fetchProducts();
</script>

<template>
    <div class="app-page-stack flex flex-col gap-4">
        <Head title="Prodotti" />
        <div class="flex items-center justify-between gap-3">
            <h1 class="app-page-title">Prodotti</h1>
            <Dropdown align="right" width="48">
                <template #trigger>
                    <button type="button" class="app-icon-btn" aria-label="Cambia ordine" data-test="sort">
                        <AppIcon name="sort" />
                    </button>
                </template>
                <template #content>
                    <button
                        v-for="option in SORTS"
                        :key="option.value"
                        type="button"
                        class="app-dropdown-link justify-between gap-3"
                        :class="{ 'font-semibold': option.value === sort }"
                        :aria-current="option.value === sort ? 'true' : undefined"
                        :data-sort="option.value"
                        @click="sort = option.value"
                    >
                        {{ option.label }}
                        <AppIcon v-if="option.value === sort" name="check" />
                    </button>
                </template>
            </Dropdown>
        </div>

        <div class="app-list-header">
            <ProductSearchField v-model="search" @barcode="openBarcode" />
            <div class="app-filter-row" role="group" aria-label="Filtra per voto">
                <button
                    v-for="option in FILTERS"
                    :key="option.value"
                    type="button"
                    class="app-filter"
                    :class="{ 'app-filter--active': filter === option.value }"
                    :aria-pressed="filter === option.value"
                    :data-filter="option.value"
                    @click="filter = option.value"
                >
                    <span v-if="option.emoji" class="text-lg leading-none" aria-hidden="true">{{ option.emoji }}</span>
                    {{ option.label }}
                </button>
            </div>
        </div>

        <p v-if="savedAt && filter !== 'unrated'" role="status" class="text-sm text-soft" data-test="saved-votes">
            Non riesco a collegarmi: questi sono i voti salvati qui, {{ formatDate(savedAt) }}.
        </p>
        <div v-if="visibleProducts.length" class="app-panel app-product-rows" data-test="product-card-list">
            <ProductRow v-for="product in visibleProducts" :key="product.barcode" :product="product" @click="openProduct(product)" />
        </div>
        <p v-else-if="loading" role="status" class="app-empty-state text-center text-soft">Caricamento prodotti…</p>
        <section v-else class="app-hero app-hero--message" data-test="empty">
            <div class="app-result-message" role="status">
                <img src="/img/mascot-cutout.webp" alt="" width="300" height="449" class="h-32 w-auto" />
                <h2 class="font-display text-4xl font-extrabold leading-tight">{{ emptyMessage.title }}</h2>
                <p class="max-w-[18rem] text-balance break-words text-lg font-medium leading-snug">{{ emptyMessage.text }}</p>
            </div>
            <button v-if="isBarcodeLike(search.trim())" type="button" class="app-result-main-button" data-test="open-barcode" @click="openBarcode(search.trim())">
                Cerca questo codice
            </button>
            <Link v-else :href="route('scanner')" class="app-result-main-button gap-2"><AppIcon name="scan" /> Scansiona</Link>
            <button v-if="search && filter === 'all'" type="button" class="app-result-link -mt-3 self-center" data-test="search-unrated" @click="filter = 'unrated'">
                Cerca tra i prodotti senza voto
            </button>
        </section>

        <ProductResult v-model="showResult" :product="selectedProduct" can-edit-barcode @edit-barcode="search = $event" @saved="fetchProducts" />
    </div>
</template>
