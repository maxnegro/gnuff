<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { decode } from '@sythos/js_barcode_universal';
import { EAN_13, EAN_8, UPC_A } from '@/utils/barcodeReader';

const FORMATS = { ean13: EAN_13, ean8: EAN_8, upca: UPC_A };
const DECODE_OPTIONS = {
    formats: Object.keys(FORMATS),
    // Niente profile: 'camera': scarta i codici EAN se lo sfondo ai bordi dell'immagine è scuro.
    // La soglia predefinita ('auto') perde i codici leggermente sfocati o inclinati
    binarizer: 'global',
    // Legge anche i codici capovolti
    tryHarder: true,
};
// La soglia è unica per tutta l'area analizzata: si alternano ritagli diversi, uno per fotogramma,
// perché lo sfondo non copra il codice. Le misure sono frazioni del fotogramma
const CROPS = [
    { width: 0.7, height: 0.15 },
    { width: 0.5, height: 0.4 },
    { width: 0.9, height: 0.2 },
    { width: 0.2, height: 0.9, vertical: true },
];
const TARGET_WIDTH = 1300;
const MAX_UPSCALE = 2;
const PAUSE_BETWEEN_FRAMES_MS = 40;

const props = defineProps({ torch: { type: Boolean, default: false } });
const emit = defineEmits(['result', 'error']);

const videoRef = ref(null);
const canvas = document.createElement('canvas');
let stream = null;
let timer = null;
let stopped = false;
let cropIndex = 0;
let lastText = null;

function readCrop(video, crop) {
    const width = video.videoWidth * crop.width;
    const height = video.videoHeight * crop.height;
    const scale = Math.min(MAX_UPSCALE, TARGET_WIDTH / (crop.vertical ? height : width));
    const drawnWidth = Math.round(width * scale);
    const drawnHeight = Math.round(height * scale);
    canvas.width = crop.vertical ? drawnHeight : drawnWidth;
    canvas.height = crop.vertical ? drawnWidth : drawnHeight;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (crop.vertical) {
        // Ruota di 90° per rendere orizzontali i codici verticali
        context.setTransform(0, 1, -1, 0, canvas.width, 0);
    }
    context.drawImage(
        video,
        (video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height,
        0, 0, drawnWidth, drawnHeight,
    );

    return decode(context.getImageData(0, 0, canvas.width, canvas.height), DECODE_OPTIONS)[0];
}

function scanFrame() {
    const video = videoRef.value;
    if (video?.videoWidth) {
        const hit = readCrop(video, CROPS[cropIndex]);
        if (!hit) {
            cropIndex = (cropIndex + 1) % CROPS.length;
        } else if (hit.text === lastText) {
            emit('result', { format: FORMATS[hit.format], text: hit.text });
        } else {
            // Una lettura sola può essere sbagliata: serve la conferma di un secondo fotogramma
            lastText = hit.text;
        }
    }

    timer = setTimeout(scanFrame, PAUSE_BETWEEN_FRAMES_MS);
}

function applyTorch() {
    // Non tutte le fotocamere hanno la torcia
    stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ torch: props.torch }] }).catch(() => {});
}

function stopStream() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
}

onMounted(async () => {
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (stopped) {
            stopStream();
            return;
        }
        videoRef.value.srcObject = stream;
        await videoRef.value.play();
        if (stopped) {
            return;
        }
        if (props.torch) {
            applyTorch();
        }
        scanFrame();
    } catch (error) {
        stopStream();
        if (!stopped) {
            emit('error', error);
        }
    }
});

watch(() => props.torch, applyTorch);

onBeforeUnmount(() => {
    stopped = true;
    clearTimeout(timer);
    stopStream();
});
</script>

<template>
    <div class="relative mx-auto w-fit">
        <video ref="videoRef" class="block max-h-screen w-full" muted playsinline />
        <div
            class="pointer-events-none absolute inset-x-[5%] inset-y-1/4 rounded-2xl border-2 border-white/80"
            aria-hidden="true"
        />
    </div>
</template>
