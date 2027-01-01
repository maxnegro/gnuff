<script setup>
import { computed } from 'vue';
import { usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import RatingBadge from '@/Components/RatingBadge.vue';
import { formatDate } from '@/utils/dates';

/** Il prodotto è nella stessa forma che riceve ProductResult. */
const props = defineProps({
    product: { type: Object, required: true },
});

const page = usePage();

const details = computed(() => {
    const { rating, author_name: author, rated_at: ratedAt } = props.product;
    if (!rating) {
        return 'Senza voto';
    }

    return [author === page.props.auth?.user?.name ? 'Tu' : author, ratedAt && formatDate(ratedAt)].filter(Boolean).join(', ');
});
</script>

<template>
    <button type="button" class="app-product-row" data-test="product-card">
        <ProductImage
            :src="product.image_url"
            :alt="product.name ? `Immagine di ${product.name}` : 'Immagine prodotto'"
            img-class="h-14 w-14 rounded-2xl object-cover"
        />
        <span class="min-w-0 flex-1">
            <span class="line-clamp-2 break-words font-semibold leading-snug">{{ product.name }}</span>
            <span class="mt-0.5 block truncate text-sm text-soft">{{ details }}</span>
            <span class="mt-1.5 block truncate font-mono text-[0.625rem] leading-none text-faint" data-test="product-barcode">EAN: {{ product.barcode }}</span>
        </span>
        <RatingBadge v-if="product.rating" :rating="product.rating" />
    </button>
</template>
