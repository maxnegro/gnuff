<script setup>
import { computed } from 'vue';
import { findRating } from '@/utils/ratings';

const props = defineProps({
    rating: { type: String, required: true },
});

const option = computed(() => findRating(props.rating));
</script>

<template>
    <span v-if="option" class="app-rating-badge" :data-rating="option.value" data-test="rating-badge">
        <span class="app-rating-badge-face" aria-hidden="true">{{ option.emoji }}</span>
        {{ option.label }}
    </span>
</template>
