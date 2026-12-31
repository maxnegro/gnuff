<script setup>
import { computed, ref } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import AppIcon from '@/Components/AppIcon.vue';
import ProductResult from '@/Components/ProductResult.vue';
import ProductRow from '@/Components/ProductRow.vue';
import ProductSearchField from '@/Components/ProductSearchField.vue';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';

defineOptions({ layout: AuthenticatedLayout });

const page = usePage();
const search = ref('');
const showResult = ref(false);
const selectedProduct = ref(null);

const ratedProducts = computed(() =>
    (page.props.ratings ?? []).map((rating) => ({
        barcode: rating.product.barcode,
        name: rating.product.name,
        image_url: rating.product.image_url,
        rating: rating.rating,
        rating_id: rating.id,
        author_name: rating.author_name,
        rated_at: rating.updated_at,
    })),
);

function openProduct(product) {
    selectedProduct.value = product;
    showResult.value = true;
}

// Il campo si svuota: il codice torna solo se va corretto
function openBarcode(barcode) {
    search.value = '';
    openProduct({ barcode });
}

function searchByName(name) {
    router.visit(route('product.list', { search: name }));
}
</script>

<template>
    <div class="app-page-stack app-home">
        <Head title="Home" />
        <section class="app-hero app-hero--home">
            <div class="flex items-center justify-between gap-3 sm:flex-col-reverse sm:items-stretch">
                <div class="min-w-0">
                    <h1 class="font-display text-[clamp(1.75rem,9vw,2.25rem)] font-extrabold leading-tight">Già provato?</h1>
                    <p class="text-balance text-base font-medium leading-snug sm:text-lg">Inquadra il codice e ti dico com'era.</p>
                </div>
                <img src="/img/mascot-cutout.webp" alt="" width="300" height="449" class="h-32 w-auto shrink-0 sm:mx-auto sm:h-48" />
            </div>
            <Link :href="route('scanner')" class="app-result-main-button gap-2"><AppIcon name="scan" /> Scansiona</Link>
            <ProductSearchField v-model="search" @barcode="openBarcode" @submit="searchByName" />
        </section>

        <section class="flex min-w-0 flex-col gap-3">
            <div class="flex min-h-[2.75rem] items-center justify-between gap-3">
                <h2 class="text-lg font-semibold">Ultime valutazioni</h2>
                <Link v-if="ratedProducts.length" :href="route('product.list')" class="app-link inline-flex min-h-[2.75rem] items-center text-sm">Vedi tutte</Link>
            </div>
            <div v-if="ratedProducts.length" class="app-panel app-product-rows">
                <ProductRow v-for="product in ratedProducts" :key="product.rating_id" :product="product" @click="openProduct(product)" />
            </div>
            <p v-else class="app-panel app-panel-pad text-soft">Ancora nessun voto. Inquadra un prodotto e dimmi com'era: la prossima volta te lo ricordo io.</p>
        </section>

        <ProductResult v-model="showResult" :product="selectedProduct" can-edit-barcode @edit-barcode="search = $event" @saved="router.reload({ only: ['ratings'] })" />
    </div>
</template>
