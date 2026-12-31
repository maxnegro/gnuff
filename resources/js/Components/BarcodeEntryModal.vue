<script setup>
import { nextTick, ref, watch } from 'vue';
import Modal from '@/Components/Modal.vue';
import { isValidEan13 } from '@/utils/ean';

const props = defineProps({
    show: { type: Boolean, default: false },
    initialValue: { type: String, default: '' },
});
const emit = defineEmits(['confirm', 'cancel']);

const barcode = ref('');
const inputRef = ref(null);

watch(
    () => props.show,
    async (isOpen) => {
        if (isOpen) {
            barcode.value = props.initialValue;
            await nextTick();
            inputRef.value?.focus();
        }
    },
);

function handleInput() {
    // Gli altri codici potrebbero essere incompleti: li conferma l'utente con il pulsante
    if (isValidEan13(barcode.value.trim())) {
        submit();
    }
}

function submit() {
    const value = barcode.value.trim();
    if (value && props.show) {
        emit('confirm', value);
    }
}
</script>

<template>
    <Modal :show="show" max-width="sm" @close="$emit('cancel')">
        <form class="flex flex-col gap-4 p-6" @submit.prevent="submit">
            <h2 class="text-lg font-semibold">Scrivi il codice a barre</h2>
            <input
                ref="inputRef"
                v-model="barcode"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                enterkeyhint="search"
                aria-label="Codice a barre"
                placeholder="Le cifre sotto le barre"
                class="app-input"
                data-test="barcode-input"
                required
                @input="handleInput"
            />
            <button type="submit" :disabled="!barcode.trim()" class="app-button-primary w-full disabled:cursor-not-allowed disabled:opacity-60">Cerca</button>
            <button type="button" class="app-button-secondary w-full" data-test="barcode-cancel" @click="$emit('cancel')">Annulla</button>
        </form>
    </Modal>
</template>
