<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
// inline: un file a parte mancherebbe dal manifest della build, e quindi dalla copia per l'uso senza connessione
import DecoderWorker from '@/utils/barcodeDecoder.worker.js?worker&inline';

// Le letture si alternano tra due ritagli del fotogramma, perché lo sfondo non copra il codice.
// width e height sono frazioni del fotogramma
const CROPS = [
    { width: 0.6, height: 0.6 },
    { width: 0.9, height: 0.4 },
];
// Su immagini più grandi la lettura rallenta troppo
const MAX_IMAGE_WIDTH = 800;
const DEV_WORKER_PATH = '/resources/js/utils/barcodeDecoder.worker.js';
const PAUSE_BETWEEN_FRAMES_MS = 40;

const props = defineProps({
    torch: { type: Boolean, default: false },
});
const emit = defineEmits(['result', 'error', 'update:hasTorch']);

const videoRef = ref(null);
const canvas = document.createElement('canvas');
let worker = null;
let stream = null;
let timer = null;
let stopped = false;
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
    const scale = Math.min(1, MAX_IMAGE_WIDTH / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(
        video,
        (video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height,
        0, 0, canvas.width, canvas.height,
    );

    return context.getImageData(0, 0, canvas.width, canvas.height);
}

function scanFrame() {
    const video = videoRef.value;
    if (!video?.videoWidth) {
        timer = setTimeout(scanFrame, PAUSE_BETWEEN_FRAMES_MS);
        return;
    }

    const { data, width, height } = captureCrop(video, CROPS[cropIndex]);
    // Il fotogramma successivo parte solo dopo la risposta, così non si accumulano immagini vecchie
    worker.postMessage({ data, width, height }, [data.buffer]);
}

function onDecoded({ data: text }) {
    if (!text) {
        cropIndex = (cropIndex + 1) % CROPS.length;
    } else if (text === lastText) {
        emit('result', text);
    } else {
        // Una lettura sola può essere sbagliata: serve la conferma di un secondo fotogramma
        lastText = text;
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
