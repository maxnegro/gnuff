<template>
  <div class="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white">
    <Head title="Scanner" />

    <div class="scanner-video absolute inset-0 overflow-hidden">
      <SythosBarcodeReader v-if="!cameraError && !paused" :torch="torchEnabled" @result="onResult" @error="showCameraError" @update:hasTorch="hasTorch = $event" />
    </div>

    <header class="scanner-bar relative flex items-center gap-3 bg-gradient-to-b from-black/70 to-transparent pb-8 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <Link :href="route('dashboard')" class="scanner-round-button" aria-label="Esci dallo scanner" data-test="exit"><AppIcon name="close" /></Link>
      <p v-if="page.props.active_list" class="min-w-0 truncate text-sm font-semibold">{{ page.props.active_list.name }}</p>
    </header>

    <div v-if="cameraError" role="alert" data-test="camera-error" class="relative mx-auto max-w-sm px-6 text-center">
      <p class="font-display text-2xl font-extrabold">Non vedo niente!</p>
      <p class="mt-2 text-sm">{{ cameraError }}</p>
      <button type="button" class="scanner-button mt-4" @click="cameraError = ''">Riprova</button>
    </div>
    <div v-else class="pointer-events-none relative flex flex-col items-center gap-4 px-6 text-center">
      <div class="aspect-[3/2] w-full max-w-sm rounded-3xl border-4 border-white/80" aria-hidden="true" />
      <p class="rounded-full bg-black/60 px-4 py-2 text-sm font-semibold">Inquadra il codice a barre</p>
    </div>

    <footer class="scanner-bar relative flex items-center justify-center gap-3 bg-gradient-to-t from-black/70 to-transparent pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-8">
      <button
        v-if="hasTorch && !cameraError"
        type="button"
        class="scanner-round-button"
        :class="{ 'scanner-round-button--active': torchEnabled }"
        aria-label="Torcia"
        :aria-pressed="torchEnabled"
        data-test="torch"
        @click="torchEnabled = !torchEnabled"
      >
        <AppIcon name="torch" />
      </button>
      <button type="button" class="scanner-button" data-test="manual-entry" @click="openBarcodeEntry('')"><AppIcon name="keyboard" /> Scrivi il codice</button>
    </footer>

    <BarcodeEntryModal :show="showBarcodeEntry" :initial-value="typedBarcode" @confirm="openTypedBarcode" @cancel="showBarcodeEntry = false" />

    <ProductResult
      v-model="showResult"
      :product="scannedProduct"
      close-label="Avanti il prossimo!"
      can-edit-barcode
      @edit-barcode="openBarcodeEntry"
    />
  </div>
</template>

<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';

import { Head, Link, usePage } from '@inertiajs/vue3';
import { computed, ref, watch } from 'vue';
import AppIcon from '@/Components/AppIcon.vue';
import BarcodeEntryModal from '@/Components/BarcodeEntryModal.vue';
import ProductResult from '@/Components/ProductResult.vue';
import SythosBarcodeReader from '@/Components/SythosBarcodeReader.vue';

defineOptions({
  layout: AuthenticatedLayout,
});

const page = usePage();

const cameraError = ref('');
const hasTorch = ref(false);
const torchEnabled = ref(false);

const showBarcodeEntry = ref(false);
const typedBarcode = ref('');
const showResult = ref(false);
const scannedProduct = ref(null);
const paused = computed(() => showBarcodeEntry.value || showResult.value);

// Chiuso il risultato, il prodotto è ancora davanti alla fotocamera: non va riaperto subito
const SAME_BARCODE_DELAY_MS = 3000;
let resultClosedAt = 0;
watch(showResult, (isOpen) => {
  if (!isOpen) {
    resultClosedAt = Date.now();
  }
});

function showCameraError(error) {
  if (window.isSecureContext === false) {
    cameraError.value = 'Il browser concede la fotocamera solo ai siti aperti in HTTPS. Intanto puoi scrivere il codice a mano.';
  } else if (error?.name === 'NotAllowedError') {
    cameraError.value = 'Consenti l\'accesso alla fotocamera nelle impostazioni del browser, oppure scrivi il codice a mano.';
  } else {
    cameraError.value = 'Verifica che la fotocamera sia collegata e non sia usata da un\'altra app, oppure scrivi il codice a mano.';
  }
}

function openBarcodeEntry(barcode) {
  typedBarcode.value = barcode;
  showBarcodeEntry.value = true;
}

function openTypedBarcode(barcode) {
  showBarcodeEntry.value = false;
  openResult(barcode);
}

function openResult(barcode) {
  scannedProduct.value = { barcode };
  showResult.value = true;
}

function onResult(barcode) {
  if (paused.value) {
    return;
  }

  const isSameBarcode = barcode === scannedProduct.value?.barcode;
  if (isSameBarcode && Date.now() - resultClosedAt < SAME_BARCODE_DELAY_MS) {
    return;
  }

  navigator.vibrate?.(80);
  openResult(barcode);
}
</script>

<style scoped>
.scanner-video :deep(video) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  object-fit: cover;
}

.scanner-bar {
  @apply px-5;
}

.scanner-button {
  @apply inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-full bg-white px-6 font-semibold text-slate-900 transition active:scale-95;
}

.scanner-round-button {
  @apply inline-flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center rounded-full bg-black/50 text-xl text-white transition active:scale-95;
}

.scanner-round-button--active {
  @apply bg-white text-slate-900;
}
</style>
