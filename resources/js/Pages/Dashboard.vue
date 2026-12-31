<script setup>







import { Head, router, usePage } from '@inertiajs/vue3'


import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import { ref, watch } from 'vue'
import BarcodeEntryModal from '@/Components/BarcodeEntryModal.vue'
import ProductResult from '@/Components/ProductResult.vue'
import ProductImage from '@/Components/ProductImage.vue'

const page = usePage()
const showResult = ref(false)
const showBarcodeEntry = ref(false)
const selectedProduct = ref(null)

function openRating(rating) {
  selectedProduct.value = {
    barcode: rating.product.barcode,
    name: rating.product.name,
    image_url: rating.product.image_url,
    rating: rating.rating,
    rating_id: rating.id,
    author_name: rating.author_name,
    rated_at: rating.updated_at,
  }
  showResult.value = true
}

function openBarcode(barcode) {
  showBarcodeEntry.value = false
  selectedProduct.value = { barcode }
  showResult.value = true
}

defineOptions({
  layout: AuthenticatedLayout,
})


const ratings = ref(page.props.ratings || [])
const touchedRatingId = ref(null)

const emojiMap = {
  gnuf: '😋',
  ok: '😊',
  meh: '😐',
  bleah: '🤮',
}

const placeholder = '/img/gnuff-placeholder-192.png';


// Aggiorna ratings quando cambiano le props di Inertia
watch(
  () => page.props.ratings,
  (newRatings) => {
    ratings.value = newRatings || []
  }
)

// Nessun fetch manuale: tutto da Inertia

</script>

<template>
  <section class="app-page-stack space-y-6">
        <Head title="Dashboard" />
        <div class="app-panel app-panel-pad flex min-h-[10rem] items-center justify-between gap-5 sm:min-h-[12rem] sm:gap-6">
          <div class="flex min-w-0 items-center">
            <img src="/img/mascot.webp" alt="" width="512" height="512" class="h-28 w-28 sm:h-36 sm:w-36 object-contain" />
          </div>
          <div class="flex flex-col gap-3 sm:flex-row">
            <button @click="$inertia.visit('/scanner')" class="app-button-primary flex items-center justify-center gap-2">📷 Scan</button>
            <button data-test="open-barcode-entry" @click="selectedProduct = null; showBarcodeEntry = true" class="app-button-secondary flex items-center justify-center gap-2">➕ EAN</button>
          </div>
        </div>

        <BarcodeEntryModal
          :show="showBarcodeEntry"
          :initial-value="selectedProduct?.barcode"
          @confirm="openBarcode"
          @cancel="showBarcodeEntry = false"
        />
        <ProductResult
          v-model="showResult"
          :product="selectedProduct"
          can-edit-barcode
          @edit-barcode="showBarcodeEntry = true"
          @saved="() => router.reload({ only: ['ratings'] })"
        />

        <div v-if="ratings.length" class="app-panel app-panel-pad">
          <h2 class="text-lg font-semibold mb-4">Valutazioni recenti</h2>
          <div class="space-y-3">
            <div v-for="rating in ratings" :key="rating.id"
              class="app-product-card touch-feedback"
              :class="{ 'touch-active': touchedRatingId === rating.id }"
              @touchstart.passive="touchedRatingId = rating.id"
              @touchend="touchedRatingId = null"
              @touchcancel="touchedRatingId = null"
              @click="openRating(rating)">
              <div class="flex items-center gap-4">
                <ProductImage
                  :src="rating.product.image_url"
                  :placeholder="placeholder"
                  :alt="rating.product.name ? `Immagine di ${rating.product.name}` : 'Immagine prodotto'"
                />
                <div class="flex-1 overflow-hidden">
                  <h3 class="font-semibold leading-snug">{{ rating.product.name }}</h3>
                  <p class="mt-1 text-xl">{{ emojiMap[rating.rating] }} <span class="text-sm font-medium">{{ rating.rating }}</span></p>
                  <p class="mt-1 text-xs text-soft">
                    Valutato il {{ new Date(rating.updated_at).toLocaleDateString('it-IT') }}
                    <span v-if="rating.product_list && rating.product_list.name">
                      in <span class="font-medium">{{ rating.product_list.name }}</span>
                    </span>
                    <span v-if="rating.author_name">
                      da <span class="font-medium">{{ rating.author_name }}</span>
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="app-panel app-empty-state text-center text-soft">
          <div class="mb-3 text-4xl" aria-hidden="true">🍽️</div>
          <p class="text-lg font-medium text-app">Non hai ancora fatto nessuna valutazione.</p>
          <p class="mt-2 text-sm">Inizia scansionando un codice o aggiungendo un nuovo prodotto.</p>
        </div>
  </section>
</template>