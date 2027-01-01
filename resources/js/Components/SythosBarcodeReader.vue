<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { EAN_13, EAN_8, UPC_A } from '@/utils/barcodeReader';
// inline: un file a parte mancherebbe dal manifest della build, e quindi dalla copia per l'uso senza connessione
import DecoderWorker from '@/utils/barcodeDecoder.worker.js?worker&inline';

const FORMATS = { ean13: EAN_13, ean8: EAN_8, upca: UPC_A };
// Ogni lettura analizza un ritaglio diverso del fotogramma, perché lo sfondo non copra il codice.
// width e height sono frazioni del fotogramma, maxWidth e maxScale limitano l'immagine analizzata
const FAST = { maxWidth: 1300, maxScale: 2 };
// Molto più lente, ma leggono anche i codici in ombra: una ogni quattro veloci e su immagini più piccole
const THOROUGH = { maxWidth: 800, maxScale: 1, thorough: true };
const FAST_CROPS = [
    { ...FAST, width: 0.7, height: 0.15 },
    { ...FAST, width: 0.5, height: 0.4 },
    { ...FAST, width: 0.9, height: 0.2 },
    { ...FAST, width: 0.2, height: 0.9, vertical: true },
];
const CROPS = [
    ...FAST_CROPS,
    { ...THOROUGH, width: 0.7, height: 0.15 },
    ...FAST_CROPS,
    { ...THOROUGH, width: 0.5, height: 0.4 },
];
// In prova: solo letture con il profilo camera, che riconosce da solo anche i codici verticali
const CAMERA_ONLY_CROPS = [
    { ...THOROUGH, width: 0.6, height: 0.6 },
    { ...THOROUGH, width: 0.9, height: 0.4 },
];
const DEV_WORKER_PATH = '/resources/js/utils/barcodeDecoder.worker.js';
const PAUSE_BETWEEN_FRAMES_MS = 40;

const props = defineProps({
    torch: { type: Boolean, default: false },
    cameraOnly: { type: Boolean, default: false },
});
const emit = defineEmits(['result', 'error', 'update:hasTorch']);

const videoRef = ref(null);
const canvas = document.createElement('canvas');
let worker = null;
let stream = null;
let timer = null;
let stopped = false;
const crops = props.cameraOnly ? CAMERA_ONLY_CROPS : CROPS;
let cropIndex = 0;
let lastText = null;

function createWorker() {
    if (!import.meta.env.DEV) {
        return new DecoderWorker();
    }
    // In sviluppo Vite risponde da un'altra origine, da cui il browser non accetta un Worker: lo importa uno locale
    const url = new URL(DEV_WORKER_PATH, import.meta.url).href;
    const source = new Blob([`import ${JSON.stringify(url)};`], { type: 'text/javascript' });

    return new Worker(URL.createObjectURL(source), { type: 'module' });
}

function captureCrop(video, crop) {
    const width = video.videoWidth * crop.width;
    const height = video.videoHeight * crop.height;
    const scale = Math.min(crop.maxScale, crop.maxWidth / (crop.vertical ? height : width));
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

    return context.getImageData(0, 0, canvas.width, canvas.height);
}

function scanFrame() {
    const video = videoRef.value;
    if (!video?.videoWidth) {
        timer = setTimeout(scanFrame, PAUSE_BETWEEN_FRAMES_MS);
        return;
    }

    const crop = crops[cropIndex];
    const { data, width, height } = captureCrop(video, crop);
    // Il fotogramma successivo parte solo dopo la risposta, così non si accumulano immagini vecchie
    worker.postMessage({ image: { data, width, height }, thorough: Boolean(crop.thorough) }, [data.buffer]);
}

function onDecoded({ data: hit }) {
    if (!hit) {
        cropIndex = (cropIndex + 1) % crops.length;
    } else if (hit.text === lastText) {
        emit('result', { format: FORMATS[hit.format], text: hit.text });
    } else {
        // Una lettura sola può essere sbagliata: serve la conferma di un secondo fotogramma
        lastText = hit.text;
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
        emit('update:hasTorch', Boolean(stream.getVideoTracks()[0]?.getCapabilities?.().torch));
        if (props.torch) {
            applyTorch();
        }
        worker = createWorker();
        worker.onmessage = onDecoded;
        worker.onerror = (event) => emit('error', event);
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
    worker?.terminate();
    stopStream();
});
</script>

<template>
    <video ref="videoRef" muted playsinline />
</template>
