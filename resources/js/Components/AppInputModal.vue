<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import Modal from '@/Components/Modal.vue';

const props = withDefaults(
    defineProps<{
        show: boolean;
        title?: string;
        initialValue?: string;
        placeholder?: string;
        type?: string;
        error?: string;
        confirmLabel?: string;
        cancelLabel?: string;
    }>(),
    {
        title: 'Inserisci valore',
        initialValue: '',
        placeholder: '',
        type: 'text',
        error: '',
        confirmLabel: 'Salva',
        cancelLabel: 'Annulla',
    },
);

const emit = defineEmits<{
    (e: 'confirm', value: string): void;
    (e: 'cancel'): void;
}>();

const inputValue = ref(props.initialValue);
const inputRef = ref<HTMLInputElement | null>(null);

watch(
    () => props.show,
    async (isOpen) => {
        if (isOpen) {
            inputValue.value = props.initialValue;
            await nextTick();
            inputRef.value?.focus();
            inputRef.value?.select();
        }
    },
);

function submit() {
    const trimmed = inputValue.value.trim();
    if (!trimmed) return;
    emit('confirm', trimmed);
}
</script>

<template>
    <Modal :show="show" max-width="sm" @close="$emit('cancel')">
        <form class="p-6" @submit.prevent="submit">
            <h2 class="text-lg font-semibold">{{ title }}</h2>
            <div class="mt-4">
                <input
                    ref="inputRef"
                    v-model="inputValue"
                    :type="type"
                    :placeholder="placeholder"
                    :aria-label="placeholder || title"
                    class="app-input w-full"
                    required
                />
                <p v-if="error" class="app-error-text mt-2" role="alert">{{ error }}</p>
            </div>
            <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                <button
                    type="button"
                    data-test="input-cancel"
                    class="app-button-secondary w-full sm:w-auto"
                    @click="$emit('cancel')"
                >
                    {{ cancelLabel }}
                </button>
                <button
                    type="submit"
                    data-test="input-confirm"
                    :disabled="!inputValue.trim()"
                    class="app-button-primary w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {{ confirmLabel }}
                </button>
            </div>
        </form>
    </Modal>
</template>
