<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { decode } from '@sythos/js_barcode_universal';
import { EAN_13, EAN_8, UPC_A } from '@/utils/barcodeReader';

const FORMATS = { ean13: EAN_13, ean8: EAN_8, upca: UPC_A };
const DECODE_OPTIONS = {
    formats: Object.keys(FORMATS),
    profile: 'camera',
    // La soglia predefinita ('auto') perde i codici leggermente sfocati o inclinati
    binarizer: 'global',
    // Evita il secondo passaggio a colori invertiti: dimezza il tempo dei fotogrammi a vuoto
    tryHarder: false,
};
// Area centrale analizzata, mostrata dal riquadro, e larghezza a cui viene riportata
const AREA = { width: 0.9, height: 0.5 };
const TARGET_WIDTH = 1040;
const MAX_UPSCALE = 2;
const PAUSE_BETWEEN_FRAMES_MS = 100;

const props = defineProps({ torch: { type: Boolean, default: false } });
const emit = defineEmits(['result', 'error']);

const videoRef = ref(null);
const canvas = document.createElement('canvas');
let stream = null;
let timer = null;
let stopped = false;

function scanFrame() {
    const video = videoRef.value;
    if (video?.videoWidth) {
        const width = video.videoWidth * AREA.width;
        const height = video.videoHeight * AREA.height;
        const scale = Math.min(MAX_UPSCALE, TARGET_WIDTH / width);
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);

        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(
            video,
            (video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height,
            0, 0, canvas.width, canvas.height,
        );

        const [hit] = decode(context.getImageData(0, 0, canvas.width, canvas.height), DECODE_OPTIONS);
        if (hit) {
            emit('result', { format: FORMATS[hit.format], text: hit.text });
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
