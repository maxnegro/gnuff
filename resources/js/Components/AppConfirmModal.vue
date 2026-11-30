<script setup lang="ts">
import Modal from '@/Components/Modal.vue';

withDefaults(
    defineProps<{
        show: boolean;
        title?: string;
        confirmLabel?: string;
        cancelLabel?: string;
        danger?: boolean;
    }>(),
    {
        title: 'Conferma operazione',
        confirmLabel: 'Conferma',
        cancelLabel: 'Annulla',
        danger: true,
    },
);

defineEmits<{
    (e: 'confirm'): void;
    (e: 'cancel'): void;
}>();
</script>

<template>
    <Modal :show="show" max-width="sm" @close="$emit('cancel')">
        <div class="p-6">
            <h2 class="text-lg font-semibold">{{ title }}</h2>
            <div class="mt-2 text-sm" :style="{ color: 'var(--app-text-soft)' }">
                <slot />
            </div>
            <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                <button
                    type="button"
                    data-test="confirm-cancel"
                    class="app-button-secondary w-full sm:w-auto"
                    @click="$emit('cancel')"
                >
                    {{ cancelLabel }}
                </button>
                <button
                    type="button"
                    data-test="confirm-accept"
                    class="w-full sm:w-auto"
                    :class="danger ? 'app-button-danger' : 'app-button-primary'"
                    @click="$emit('confirm')"
                >
                    {{ confirmLabel }}
                </button>
            </div>
        </div>
    </Modal>
</template>
