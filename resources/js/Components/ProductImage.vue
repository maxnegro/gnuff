<script setup lang="ts">
import { ref, watch } from 'vue';

const props = withDefaults(
    defineProps<{
        src?: string | null;
        placeholder?: string;
        alt: string;
        imgClass?: string;
    }>(),
    {
        src: '',
        placeholder: '/img/gnuff-placeholder-192.png',
        imgClass: 'h-16 w-16 rounded-2xl object-cover',
    },
);

const loaded = ref(false);
const currentSrc = ref(props.src || props.placeholder);

watch(
    () => [props.src, props.placeholder],
    () => {
        loaded.value = false;
        currentSrc.value = props.src || props.placeholder;
    },
);

function handleLoad() {
    loaded.value = true;
}

function handleError() {
    if (currentSrc.value !== props.placeholder) {
        currentSrc.value = props.placeholder;
    } else {
        loaded.value = true;
    }
}
</script>

<template>
    <div class="relative flex-shrink-0 overflow-hidden rounded-2xl">
        <div
            v-if="!loaded"
            class="skeleton-loader absolute inset-0"
            aria-hidden="true"
        />
        <img
            :src="currentSrc"
            :alt="alt"
            loading="lazy"
            :class="[imgClass, 'transition-opacity duration-200', loaded ? 'opacity-100' : 'opacity-0']"
            @load="handleLoad"
            @error="handleError"
        />
    </div>
</template>
