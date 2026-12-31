<template>
  <div class="app-page-stack">
      <Head title="Scanner" />
      <!-- Modale prodotto/valutazione riutilizzabile -->
      <ProductRatingModal
        v-model="showProductModal"
        :initial-step="modalStep"
        :initial-form="modalForm"
        :rating-id="modalRatingId"
        :read-only-if-rated="true"
        @saved="onModalSaved"
        @update:modelValue="val => { if (!val) onModalClosed() }"
      />

      <section>
        <div class="app-panel app-panel-pad overflow-hidden">
          <div class="app-surface-soft rounded-[24px] border-dashed border-primary-400/50 p-4">
            <div class="overflow-hidden rounded-[20px] bg-app-muted" :style="{ minHeight: 'clamp(16rem, 56vh, 24rem)' }">
              <div v-if="cameraError" role="alert" data-test="camera-error" class="flex items-center justify-center px-4 text-center sm:px-6" :style="{ minHeight: 'clamp(16rem, 56vh, 24rem)' }">
                <div>
                  <p class="text-lg font-semibold">Fotocamera non disponibile</p>
                  <p class="mt-2 text-sm text-soft">{{ cameraError }}</p>
                  <button type="button" class="app-button-secondary mt-4" @click="checkCamera">Riprova</button>
                </div>
              </div>
              <SythosBarcodeReader v-else-if="cameraReady && !scannerPaused && engine === 'sythos'" @result="onResult" @error="showCameraError" :torch="torchEnabled" />
              <StreamBarcodeReader v-else-if="cameraReady && !scannerPaused" :ref="configureBarcodeReader" @result="onResult" :torch="torchEnabled" />
              <div v-else-if="scannerPaused" class="flex items-center justify-center px-4 text-center sm:px-6" :style="{ minHeight: 'clamp(16rem, 56vh, 24rem)' }">
                <div>
                  <p class="text-lg font-semibold">Scanner in pausa</p>
                  <p class="mt-2 text-sm text-soft">Riprendi la scansione dopo aver chiuso o salvato la modale prodotto.</p>
                </div>
              </div>
            </div>
          </div>

          <label class="mt-4 flex items-center justify-between gap-3 text-sm text-soft">
            Lettore
            <select v-model="engine" class="app-select" data-test="engine">
              <option value="zxing">ZXing</option>
              <option value="sythos">Js_Barcode_Universal</option>
            </select>
          </label>

          <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button @click="toggleTorch" class="btn app-button-secondary flex-1">🔦 Torcia</button>
            <button @click="togglePause" class="btn app-button-primary flex-1">
              {{ scannerPaused ? '▶️ Riprendi' : '⏸️ Pausa' }}
            </button>
            <button type="button" data-test="manual-entry" @click="openManualEntry" class="btn app-button-secondary flex-1">⌨️ Inserisci EAN</button>
          </div>
        </div>
      </section>
  </div>
</template>

<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';

import { Head } from '@inertiajs/vue3';
import { defineAsyncComponent, onMounted, ref, watch } from 'vue';
import { StreamBarcodeReader } from '@teckel/vue-barcode-reader';
import axios from 'axios';
import ProductRatingModal from '@/Components/ProductRatingModal.vue';
import { configureBarcodeReader, SUPPORTED_FORMATS } from '@/utils/barcodeReader';

// In un chunk separato perché pesa quanto ZXing
const SythosBarcodeReader = defineAsyncComponent(() => import('@/Components/SythosBarcodeReader.vue'));

defineOptions({
  layout: AuthenticatedLayout,
});


const ENGINE_KEY = 'gnuff-scanner-engine';
const engine = ref(localStorage.getItem(ENGINE_KEY) === 'sythos' ? 'sythos' : 'zxing');
watch(engine, (value) => localStorage.setItem(ENGINE_KEY, value));

const cameraReady = ref(false);
const cameraError = ref('');
const torchEnabled = ref(false);
const scannerPaused = ref(false);
// Stato per la modale prodotto/valutazione
const showProductModal = ref(false);
const modalStep = ref('ean');
const modalForm = ref({ barcode: '', name: '', image_url: '', rating: '' });
const modalRatingId = ref(null);
let lastScannedBarcode = '';
let barcodeLookupInFlight = false;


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
  cameraError.value = error?.name === 'NotAllowedError'
    ? 'Consenti l\'accesso alla fotocamera nelle impostazioni del browser, oppure inserisci il codice a mano.'
    : 'Verifica che la fotocamera sia collegata, non sia usata da un\'altra app e che il sito sia aperto in HTTPS.';
}

onMounted(checkCamera);

function openManualEntry() {
  scannerPaused.value = true;
  modalForm.value = { barcode: '', name: '', image_url: '', rating: '' };
  modalRatingId.value = null;
  modalStep.value = 'ean';
  showProductModal.value = true;
}

function toggleTorch() {
  torchEnabled.value = !torchEnabled.value;
}

function togglePause() {
  scannerPaused.value = !scannerPaused.value;
}

async function onResult(result) {
  if (SUPPORTED_FORMATS.includes(result.format)) {
    const barcode = result.text;
    if (barcode === lastScannedBarcode || barcodeLookupInFlight) {
      return;
    }

    lastScannedBarcode = barcode;
    barcodeLookupInFlight = true;
    scannerPaused.value = true;
    try {
      const response = await axios.get(`/product/${encodeURIComponent(barcode)}`);
      // Prepara dati per la modale
      modalForm.value = {
        barcode,
        name: response.data.product?.name || '',
        image_url: response.data.product?.image_url || '',
        rating: response.data.rating || '',
      };
      modalRatingId.value = response.data.rating_id || null;
      modalStep.value = 'dati';
      showProductModal.value = true;
    } catch (error) {
      // Prodotto non trovato o lookup temporaneamente non disponibile
      modalForm.value = { barcode, name: '', image_url: '', rating: '' };
      modalRatingId.value = null;
      modalStep.value = 'errore';
      showProductModal.value = true;
    } finally {
      barcodeLookupInFlight = false;
    }
  }
}

function onModalSaved() {
  showProductModal.value = false;
  scannerPaused.value = false;
  lastScannedBarcode = '';
}

function onModalClosed() {
  scannerPaused.value = false;
  lastScannedBarcode = '';
}

</script>

<style scoped>
.btn {
  padding: 0.5rem 1rem;
  font-weight: bold;
}
</style>
