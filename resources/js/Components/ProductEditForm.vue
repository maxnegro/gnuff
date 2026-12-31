<script setup>
import { ref } from 'vue';
import axios from 'axios';
import AppIcon from '@/Components/AppIcon.vue';
import ImageCropModal from '@/Components/ImageCropModal.vue';
import ProductImage from '@/Components/ProductImage.vue';
import { apiErrorMessage } from '@/utils/apiErrors';
import { validateImageFile } from '@/utils/imageFileValidation';

const props = defineProps({
    barcode: { type: String, required: true },
    name: { type: String, required: true },
    imageUrl: { type: String, default: '' },
});
const emit = defineEmits(['saved', 'image-saved', 'cancel']);

const nameDraft = ref(props.name);
const urlDraft = ref('');
const saving = ref(false);
const error = ref('');
const showCrop = ref(false);
const cropModalRef = ref(null);
const fileInputRef = ref(null);
const cameraInputRef = ref(null);

async function chooseImage(event) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) {
        return;
    }

    error.value = '';
    const validation = validateImageFile(file);
    if (!validation.isValid) {
        error.value = validation.error;
    } else {
        try {
            await cropModalRef.value.loadImageFromFile(file);
            showCrop.value = true;
        } catch {
            error.value = 'Non sono riuscito ad aprire la foto.';
        }
    }
    // Permette di scegliere di nuovo lo stesso file
    input.value = '';
}

async function uploadImage(base64) {
    showCrop.value = false;
    await save(async () => {
        const { data } = await axios.post(`/product/${encodeURIComponent(props.barcode)}/image`, { image_base64: base64 });
        emit('image-saved', data.image_url);
    }, 'Foto non salvata. Riprova.');
}

async function submit() {
    const name = nameDraft.value.trim();
    const url = urlDraft.value.trim();
    if (!name || saving.value) {
        return;
    }

    await save(async () => {
        const { data } = await axios.put(`/product/${encodeURIComponent(props.barcode)}`, {
            name,
            ...(url ? { image_url: url } : {}),
        });
        emit('saved', { name, imageUrl: data.product?.image_url ?? props.imageUrl });
    }, 'Modifiche non salvate. Riprova.');
}

async function save(request, fallbackMessage) {
    saving.value = true;
    error.value = '';
    try {
        await request();
    } catch (e) {
        error.value = apiErrorMessage(e, fallbackMessage);
    } finally {
        saving.value = false;
    }
}

/**
 * Chiude il ritaglio, se è aperto, e dice se lo era.
 */
function closeCrop() {
    const wasOpen = showCrop.value;
    showCrop.value = false;

    return wasOpen;
}

defineExpose({ closeCrop });
</script>

<template>
    <form class="flex flex-col gap-4" data-test="product-edit-form" @submit.prevent="submit">
        <h2 class="font-display text-2xl font-extrabold">Modifica prodotto</h2>

        <div class="app-result-card flex-wrap">
            <ProductImage :src="imageUrl" :alt="`Immagine di ${name}`" />
            <div class="flex flex-1 flex-col gap-2">
                <button type="button" class="app-button-secondary" :disabled="saving" @click="cameraInputRef.click()"><AppIcon name="camera" /> Scatta foto</button>
                <button type="button" class="app-button-secondary" :disabled="saving" @click="fileInputRef.click()"><AppIcon name="image" /> Scegli immagine</button>
            </div>
            <input ref="cameraInputRef" type="file" accept="image/*" capture="environment" class="hidden" data-test="camera-input" @change="chooseImage" />
            <input ref="fileInputRef" type="file" accept="image/*" class="hidden" data-test="file-input" @change="chooseImage" />
        </div>

        <label class="flex flex-col gap-1 text-sm font-semibold">
            Nome
            <input v-model="nameDraft" type="text" maxlength="255" autocomplete="off" required class="app-input font-normal" data-test="edit-name" />
        </label>
        <label class="flex flex-col gap-1 text-sm font-semibold">
            Oppure prendi l'immagine da un indirizzo web
            <input v-model="urlDraft" type="url" autocomplete="off" placeholder="https://…" class="app-input font-normal" data-test="edit-image-url" />
        </label>

        <p class="text-sm">Nome e foto sono gli stessi per tutti gli utenti di Gnuff.</p>
        <p v-if="error" role="alert" class="app-error-text" data-test="edit-error">{{ error }}</p>

        <button type="submit" class="app-result-main-button disabled:opacity-60" :disabled="saving || !nameDraft.trim()">
            {{ saving ? 'Salvo…' : 'Salva' }}
        </button>
        <button type="button" class="app-result-link" data-test="edit-cancel" @click="$emit('cancel')">Annulla</button>

        <ImageCropModal ref="cropModalRef" :is-open="showCrop" @close="showCrop = false" @confirm="uploadImage" />
    </form>
</template>
