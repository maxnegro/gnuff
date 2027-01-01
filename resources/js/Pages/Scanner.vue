<template>
  <div class="fixed inset-0 z-50 flex flex-col justify-between bg-black text-white">
    <Head title="Scanner" />

    <div class="scanner-video absolute inset-0 overflow-hidden">
      <template v-if="cameraReady && !paused">
        <SythosBarcodeReader v-if="engine !== 'zxing'" :camera-only="engine === 'sythos-camera'" :torch="torchEnabled" @result="onResult" @error="showCameraError" @update:hasTorch="hasTorch = $event" />
        <StreamBarcodeReader v-else :ref="configureBarcodeReader" :torch="torchEnabled" @result="onResult" @update:hasTorch="hasTorch = $event" />
      </template>
    </div>

    <header class="scanner-bar relative flex items-center gap-3 bg-gradient-to-b from-black/70 to-transparent pb-8 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <Link :href="route('dashboard')" class="scanner-round-button" aria-label="Esci dallo scanner" data-test="exit"><AppIcon name="close" /></Link>
      <p v-if="page.props.active_list" class="min-w-0 truncate text-sm font-semibold">{{ page.props.active_list.name }}</p>
    </header>

    <div v-if="cameraError" role="alert" data-test="camera-error" class="relative mx-auto max-w-sm px-6 text-center">
      <p class="font-display text-2xl font-extrabold">Non vedo niente!</p>
      <p class="mt-2 text-sm">{{ cameraError }}</p>
      <button type="button" class="scanner-button mt-4" @click="checkCamera">Riprova</button>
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
      <button type="button" class="scanner-round-button" aria-label="Opzioni" data-test="options" @click="showOptions = true"><AppIcon name="settings" /></button>
    </footer>

    <Modal :show="showOptions" max-width="sm" @close="showOptions = false">
      <div class="flex flex-col gap-4 p-6">
        <h2 class="text-lg font-semibold">Opzioni</h2>
        <label class="flex flex-col gap-1 text-sm font-semibold">
          Lettore
          <select v-model="engine" class="app-select font-normal" data-test="engine">
            <option value="zxing">ZXing</option>
            <option value="sythos">Js_Barcode_Universal</option>
            <option value="sythos-camera">Js_Barcode_Universal, solo camera (prova)</option>
          </select>
        </label>
        <p class="text-sm text-soft">Se un codice non viene letto, prova con l'altro.</p>
        <button type="button" class="app-button-primary w-full" @click="showOptions = false">Fatto</button>
      </div>
    </Modal>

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
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue';
import { StreamBarcodeReader } from '@teckel/vue-barcode-reader';
import AppIcon from '@/Components/AppIcon.vue';
import BarcodeEntryModal from '@/Components/BarcodeEntryModal.vue';
import Modal from '@/Components/Modal.vue';
import ProductResult from '@/Components/ProductResult.vue';
import { configureBarcodeReader, SUPPORTED_FORMATS } from '@/utils/barcodeReader';

// In un chunk separato perché pesa quanto ZXing
const SythosBarcodeReader = defineAsyncComponent(() => import('@/Components/SythosBarcodeReader.vue'));

defineOptions({
  layout: AuthenticatedLayout,
});

const page = usePage();

const ENGINE_KEY = 'gnuff-scanner-engine';
const savedEngine = localStorage.getItem(ENGINE_KEY);
const engine = ref(['sythos', 'sythos-camera'].includes(savedEngine) ? savedEngine : 'zxing');
watch(engine, (value) => {
  localStorage.setItem(ENGINE_KEY, value);
  // Lo comunica di nuovo il lettore scelto
  hasTorch.value = false;
});

const cameraReady = ref(false);
const cameraError = ref('');
const hasTorch = ref(false);
const torchEnabled = ref(false);

const showOptions = ref(false);
const showBarcodeEntry = ref(false);
const typedBarcode = ref('');
const showResult = ref(false);
const scannedProduct = ref(null);
const paused = computed(() => showOptions.value || showBarcodeEntry.value || showResult.value);

// Chiuso il risultato, il prodotto è ancora davanti alla fotocamera: non va riaperto subito
const SAME_BARCODE_DELAY_MS = 3000;
let resultClosedAt = 0;
watch(showResult, (isOpen) => {
  if (!isOpen) {
    resultClosedAt = Date.now();
  }
});

// Il lettore non segnala i permessi negati e ritenta all'infinito: va montato solo se la fotocamera risponde.
async function checkCamera() {
  cameraError.value = '';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    stream.getTracks().forEach((track) => track.stop());
    cameraReady.value = true;
  } catch (error) {
    showCameraError(error);
  }
}

function showCameraError(error) {
  if (window.isSecureContext === false) {
    cameraError.value = 'Il browser concede la fotocamera solo ai siti aperti in HTTPS. Intanto puoi scrivere il codice a mano.';
  } else if (error?.name === 'NotAllowedError') {
    cameraError.value = 'Consenti l\'accesso alla fotocamera nelle impostazioni del browser, oppure scrivi il codice a mano.';
  } else {
    cameraError.value = 'Verifica che la fotocamera sia collegata e non sia usata da un\'altra app, oppure scrivi il codice a mano.';
  }
}

onMounted(checkCamera);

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

function onResult({ format, text }) {
  if (!SUPPORTED_FORMATS.includes(format) || paused.value) {
    return;
  }

  const isSameBarcode = text === scannedProduct.value?.barcode;
  if (isSameBarcode && Date.now() - resultClosedAt < SAME_BARCODE_DELAY_MS) {
    return;
  }

  navigator.vibrate?.(80);
  openResult(text);
}
</script>

<style scoped>
/* I lettori hanno misure e mirino propri: qui il video riempie lo schermo e il mirino è uno solo */
.scanner-video :deep(.scanner-container) {
  position: static;
}

.scanner-video :deep(video) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  object-fit: cover;
}

.scanner-video :deep(.overlay-element),
.scanner-video :deep(.laser) {
  display: none;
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
