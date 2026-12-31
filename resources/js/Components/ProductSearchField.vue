<script setup>
import { nextTick, ref } from 'vue';
import AppIcon from '@/Components/AppIcon.vue';
import { isBarcodeLike, isValidEan13 } from '@/utils/ean';

const search = defineModel({ type: String, default: '' });
const emit = defineEmits(['barcode', 'submit']);

const inputRef = ref(null);

async function handleInput() {
    // Il valore del modello arriva dal genitore solo dopo questo evento
    await nextTick();
    const value = search.value.trim();
    // Gli altri codici potrebbero essere incompleti: li conferma l'utente
    if (isValidEan13(value)) {
        emit('barcode', value);
    }
}

function handleSubmit() {
    const value = search.value.trim();
    if (!value) {
        return;
    }

    emit(isBarcodeLike(value) ? 'barcode' : 'submit', value);
}

function clear() {
    search.value = '';
    inputRef.value?.focus();
}
</script>

<template>
    <form class="relative" role="search" @submit.prevent="handleSubmit">
        <AppIcon name="search" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-soft" />
        <input
            ref="inputRef"
            v-model="search"
            type="text"
            autocomplete="off"
            enterkeyhint="search"
            aria-label="Cerca per nome o codice a barre"
            placeholder="Nome o codice a barre"
            class="app-input app-search-input"
            data-test="search"
            @input="handleInput"
        />
        <button
            v-if="search"
            type="button"
            class="app-icon-btn absolute right-1 top-1/2 -translate-y-1/2"
            aria-label="Cancella la ricerca"
            data-test="clear-search"
            @click="clear"
        >
            <AppIcon name="close" class="h-4 w-4" />
        </button>
    </form>
</template>
