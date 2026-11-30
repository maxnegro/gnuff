<template>
  <div class="app-page-stack space-y-6">
    <AppToast />

    <section class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div><h1 class="app-page-title">Prodotti</h1></div>
      <div class="app-surface-soft flex flex-col gap-2 rounded-3xl p-2 sm:flex-row sm:items-center">
        <button @click="toggleShowAll" class="app-button-secondary w-full text-xs font-semibold uppercase tracking-[0.18em]">
          {{ showAll ? 'solo con valutazione' : 'mostra tutti' }}
        </button>
      </div>
    </section>

    <section class="app-panel app-panel-pad">
      <div class="app-list-header">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            v-model="search"
            type="text"
            placeholder="Cerca per nome o barcode..."
            class="app-input w-full sm:flex-1"
          />
          <div class="flex items-center gap-2">
            <select
              v-model="sort.field"
              aria-label="Ordina per"
              class="app-select flex-1 sm:w-40"
            >
              <option v-for="opt in sortOptions" :key="opt.value" :value="opt.value">
                Ordina: {{ opt.label }}
              </option>
            </select>
            <button
              type="button"
              @click="toggleSortDirection"
              :aria-label="sort.direction === 'asc' ? 'Ordine crescente' : 'Ordine decrescente'"
              class="app-button-secondary px-3 py-2.5 text-xs font-semibold"
              data-test="sort-direction"
            >
              {{ sort.direction === 'asc' ? '▲' : '▼' }}
            </button>
          </div>
        </div>
      </div>

      <div v-if="filteredProducts.length" class="space-y-3" data-test="product-card-list">
        <div
          v-for="product in filteredProducts"
          :key="product.id"
          class="app-product-card touch-feedback"
          :class="{ 'touch-active': touchedProductId === product.id }"
          data-test="product-card"
          role="button"
          tabindex="0"
          @touchstart.passive="touchedProductId = product.id"
          @touchend="touchedProductId = null"
          @touchcancel="touchedProductId = null"
          @click="openEditModal(product)"
          @keydown.enter="openEditModal(product)"
          @keydown.space.prevent="openEditModal(product)"
        >
          <div class="flex items-center gap-4">
            <ProductImage
              :src="product.image_url"
              :placeholder="placeholder"
              :alt="product.name || 'Immagine prodotto'"
            />
            <div class="flex-1 min-w-0">
              <h3 class="font-semibold leading-snug truncate">{{ product.name }}</h3>
              <p class="mt-0.5 font-mono text-xs text-soft">
                {{ product.barcode }}
              </p>
              <p v-if="ratings[product.id]?.value" class="mt-1 text-xl">
                {{ ratingEmojis[ratings[product.id].value] }}
                <span class="text-sm font-medium">{{ ratings[product.id].value }}</span>
              </p>
              <p v-else class="mt-1 text-xs text-soft">
                Non ancora valutato
              </p>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="app-empty-state text-center text-soft">
        <div class="mb-3 text-4xl" aria-hidden="true">📦</div>
        <p class="text-base font-medium text-app">Nessun prodotto trovato.</p>
        <p class="mt-1 text-sm">Prova a modificare la ricerca o a mostrare tutti i prodotti.</p>
      </div>
    </section>

    <ProductRatingModal
      v-model="showProductModal"
      :initial-step="modalStep"
      :initial-form="modalForm"
      :rating-id="modalRatingId"
      @saved="onModalSaved"
    />
  </div>
</template>

<script setup>
import ProductRatingModal from '@/Components/ProductRatingModal.vue';
import ProductImage from '@/Components/ProductImage.vue';
import AppToast from '@/Components/AppToast.vue';
import { useToast } from '@/composables/useToast';

const { show: showNotification } = useToast();

const touchedProductId = ref(null);

const showProductModal = ref(false);
const modalStep = ref('ean');
const modalForm = ref({ barcode: '', name: '', image_url: '', rating: '' });
const modalRatingId = ref(null);

function handleImageError(e) {
  e.target.src = placeholder;
}

function openEditModal(product) {
  modalForm.value = {
    barcode: product.barcode,
    name: product.name,
    image_url: product.image_url,
    rating: ratings.value[product.id]?.value || '',
  };
  modalRatingId.value = ratings.value[product.id]?.id || null;
  modalStep.value = 'dati';
  showProductModal.value = true;
}

function onModalSaved() {
  showProductModal.value = false;
  fetchProducts();
}
const ratingEmojis = { gnuf: '😋', ok: '😊', meh: '😐', bleah: '🤮' };
const placeholder = '/img/gnuff-placeholder-192.png';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
defineOptions({ layout: AuthenticatedLayout });

import { ref, computed, watch } from 'vue';
import axios from 'axios';
import { usePage } from '@inertiajs/vue3';


const page = usePage();
const activeListId = computed(() => page.props.active_list ? page.props.active_list.id : null);

const products = ref([]);
const search = ref('');
const sort = ref({ field: 'name', direction: 'asc' });
const ratings = ref({});
const showAll = ref(false); // default: solo con valutazione

const sortOptions = [
  { value: 'name', label: 'Nome' },
  { value: 'barcode', label: 'Barcode' },
  { value: 'rating', label: 'Valore' },
];
const fetchProducts = async () => {
  // console.log('fetchProducts chiamata, activeListId:', activeListId.value);
  if (!activeListId.value) {
    console.log('Nessuna lista attiva, esco');
    products.value = [];
    ratings.value = {};
    return;
  }
  try {
    // Carica tutti i prodotti (senza filtro lista)
    const pres = await axios.get(`/api/products?per_page=100`);
    // console.log('Risposta /api/products:', pres.data);
    // Adatta qui se la struttura non è pres.data.data
    if (Array.isArray(pres.data)) {
      products.value = pres.data;
    } else if (Array.isArray(pres.data.data)) {
      products.value = pres.data.data;
    } else if (pres.data && pres.data.products) {
      products.value = pres.data.products;
    } else {
      products.value = [];
    }
    // console.log('Prodotti caricati:', products.value);
    // Carica tutti i rating dell'utente per la lista attiva
    const res = await axios.get(`/api/ratings?per_page=100&list_id=${activeListId.value}`);
    ratings.value = {};
    res.data.data.forEach(r => {
      if (r.product && r.rating) ratings.value[r.product.id] = { id: r.id, value: r.rating };
    });
    // console.log('Ratings caricati:', ratings.value);
  } catch (e) {
    console.error('Errore in fetchProducts:', e);
  }
};

const filteredProducts = computed(() => {
  let list = products.value.filter(p =>
    (!search.value ||
      p.name?.toLowerCase().includes(search.value.toLowerCase()) ||
      p.barcode?.includes(search.value))
  );
  // Se showAll è false, mostra solo prodotti con rating
  if (!showAll.value) {
    list = list.filter(p => ratings.value[p.id]?.value);
  }
  if (sort.value.field) {
    list = [...list].sort((a, b) => {
      if (sort.value.field === 'rating') {
        const order = { gnuf: 4, ok: 3, meh: 2, bleah: 1, '': 0, null: 0, undefined: 0 };
        const ra = order[ratings.value[a.id]?.value] ?? 0;
        const rb = order[ratings.value[b.id]?.value] ?? 0;
        if (ra < rb) return sort.value.direction === 'asc' ? -1 : 1;
        if (ra > rb) return sort.value.direction === 'asc' ? 1 : -1;
        return 0;
      } else {
        const fa = a[sort.value.field]?.toString().toLowerCase() ?? '';
        const fb = b[sort.value.field]?.toString().toLowerCase() ?? '';
        if (fa < fb) return sort.value.direction === 'asc' ? -1 : 1;
        if (fa > fb) return sort.value.direction === 'asc' ? 1 : -1;
        return 0;
      }
    });
  }
  return list;
});
function toggleShowAll() {
  showAll.value = !showAll.value;
}

function toggleSortDirection() {
  sort.value.direction = sort.value.direction === 'asc' ? 'desc' : 'asc';
}

function sortBy(field) {
  if (sort.value.field === field) {
    sort.value.direction = sort.value.direction === 'asc' ? 'desc' : 'asc';
  } else {
    sort.value.field = field;
    sort.value.direction = 'asc';
  }
}

async function rateProduct(product) {
  const value = ratings.value[product.id];
  if (!value) return;
  await axios.post('/api/rate', { barcode: product.barcode, value });
}


// Aggiorna prodotti e rating quando cambia la lista attiva
watch(activeListId, () => {
  fetchProducts();
});

// Primo caricamento
fetchProducts();
</script>
