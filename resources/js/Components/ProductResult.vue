<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import axios from 'axios';
import { usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { apiErrorMessage, lookupErrorMessage } from '@/utils/apiErrors';
import { findRating, RATINGS, UNRATED } from '@/utils/ratings';

const props = defineProps({
    modelValue: { type: Boolean, default: false },
    /**
     * { barcode, name, image_url, rating, rating_id, author_name, rated_at }
     * Con il solo barcode i dati li cerca la schermata.
     */
    product: { type: Object, default: null },
    closeLabel: { type: String, default: 'Chiudi' },
    canEditBarcode: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue', 'saved', 'edit-barcode']);

const page = usePage();
const dialogRef = ref(null);

const status = ref('loading'); // loading | ready | error
const barcode = ref('');
const name = ref('');
const nameDraft = ref('');
const imageUrl = ref('');
const vote = ref(emptyVote());
const undoVote = ref(null);
const saving = ref(false);
const error = ref('');
let changed = false;
// Cambia a ogni apertura e chiusura: le risposte arrivate dopo non riguardano più ciò che si vede
let session = 0;

const audience = computed(() => (page.props.active_list_is_shared ? 'shared' : 'solo'));
const currentRating = computed(() => findRating(vote.value.rating));
const canVote = computed(() => !saving.value && Boolean(name.value || nameDraft.value.trim()));
const isGloomy = computed(() => ['meh', 'bleah'].includes(vote.value.rating));

const heading = computed(() => {
    if (status.value === 'loading') {
        return { title: 'Codice letto, cerco…', text: 'Un attimo di pazienza.' };
    }
    if (status.value === 'error') {
        return { title: 'Uffa!', text: error.value };
    }
    if (!name.value) {
        return { title: 'E questo cos\'è?', text: 'Non lo conosco ancora: scrivi come si chiama e dagli un voto.' };
    }

    const copy = currentRating.value ?? UNRATED;

    return { title: copy.title, text: copy[audience.value] };
});

const authorLine = computed(() => {
    const { rating, author, ratedAt } = vote.value;
    if (!rating) {
        return '';
    }

    const who = author === page.props.auth?.user?.name ? 'Parola tua' : author && `Parola di ${author}`;

    return [who, ratedAt && formatDate(ratedAt)].filter(Boolean).join(', ');
});

function emptyVote() {
    return { rating: '', id: null, author: '', ratedAt: null };
}

function formatDate(value) {
    const date = new Date(value);
    const isThisYear = date.getFullYear() === new Date().getFullYear();

    return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: isThisYear ? undefined : 'numeric' });
}

function open() {
    session++;
    const product = props.product ?? {};
    barcode.value = product.barcode ?? '';
    name.value = product.name || '';
    nameDraft.value = '';
    imageUrl.value = product.image_url || '';
    vote.value = {
        rating: product.rating || '',
        id: product.rating_id ?? null,
        author: product.author_name || '',
        ratedAt: product.rated_at ?? null,
    };
    undoVote.value = null;
    saving.value = false;
    error.value = '';
    changed = false;

    if (!name.value) {
        lookup();
        return;
    }

    status.value = 'ready';
    if (!imageUrl.value) {
        fillMissingImage();
    }
}

async function fetchProduct() {
    const { data } = await axios.get(`/product/${encodeURIComponent(barcode.value)}`);

    return data;
}

async function lookup() {
    const current = session;
    status.value = 'loading';
    error.value = '';

    try {
        const data = await fetchProduct();
        if (current !== session) {
            return;
        }
        name.value = data.product?.name || '';
        imageUrl.value = data.product?.image_url || '';
        vote.value = {
            rating: data.rating || '',
            id: data.rating_id ?? null,
            author: data.author_name || '',
            ratedAt: data.rated_at ?? null,
        };
        status.value = 'ready';
    } catch (e) {
        if (current === session) {
            error.value = lookupErrorMessage(e);
            status.value = 'error';
        }
    }
}

async function fillMissingImage() {
    const current = session;
    try {
        const data = await fetchProduct();
        if (current === session && !imageUrl.value) {
            imageUrl.value = data.product?.image_url || '';
        }
    } catch {
        // Resta il segnaposto
    }
}

function enterManually() {
    error.value = '';
    status.value = 'ready';
}

/**
 * Esegue un salvataggio che può finire quando la schermata è già chiusa o mostra altro.
 */
async function save(request, fallbackMessage) {
    const current = session;
    saving.value = true;
    error.value = '';

    try {
        await request(() => current === session);
        if (current === session) {
            changed = true;
        } else {
            emit('saved');
        }

        return true;
    } catch (e) {
        if (current === session) {
            error.value = apiErrorMessage(e, fallbackMessage);
        }

        return false;
    } finally {
        if (current === session) {
            saving.value = false;
        }
    }
}

async function postVote(value) {
    const { data } = await axios.post('/rate', { barcode: barcode.value, value });

    return {
        rating: value,
        id: data.rating?.id ?? null,
        author: data.rating?.author_name || '',
        ratedAt: data.rating?.updated_at ?? null,
    };
}

async function chooseVote(value) {
    if (!canVote.value || value === vote.value.rating) {
        return;
    }

    const current = session;
    const previous = vote.value;
    const newName = name.value ? '' : nameDraft.value.trim();
    vote.value = { ...emptyVote(), rating: value };
    undoVote.value = null;

    const saved = await save(async (isCurrent) => {
        if (newName) {
            await axios.put(`/product/${encodeURIComponent(barcode.value)}`, {
                name: newName,
                ...(imageUrl.value ? { image_url: imageUrl.value } : {}),
            });
            if (isCurrent()) {
                name.value = newName;
                changed = true;
            }
        }
        const result = await postVote(value);
        if (isCurrent()) {
            vote.value = result;
            undoVote.value = previous;
        }
    }, 'Voto non salvato. Controlla la connessione e riprova.');

    if (!saved && current === session) {
        vote.value = previous;
    }
}

function undo() {
    const target = undoVote.value;

    return save(async (isCurrent) => {
        let result = emptyVote();
        if (target.rating) {
            result = await postVote(target.rating);
        } else {
            await axios.delete(`/api/rate/${vote.value.id}`);
        }
        if (isCurrent()) {
            vote.value = result;
            undoVote.value = null;
        }
    }, 'Non sono riuscito ad annullare. Riprova.');
}

// Chiamata anche dagli eventi del <dialog>: "cancel" è il tasto Indietro di Android
function close() {
    if (props.modelValue) {
        emit('update:modelValue', false);
    }
}

function editBarcode() {
    emit('edit-barcode', barcode.value);
    close();
}

function handleKeydown(event) {
    // Modal.vue blocca ESC su tutta la pagina, quindi il <dialog> non si chiude da solo
    if (event.key === 'Escape' && props.modelValue) {
        event.preventDefault();
        close();
    }
}

async function syncDialog() {
    document.body.style.overflow = props.modelValue ? 'hidden' : '';
    await nextTick();
    if (props.modelValue && !dialogRef.value?.open) {
        dialogRef.value?.showModal?.();
    } else if (!props.modelValue) {
        dialogRef.value?.close?.();
    }
}

if (props.modelValue) {
    open();
}

watch(
    () => [props.modelValue, props.product],
    ([isOpen], [wasOpen]) => {
        if (isOpen) {
            open();
        } else if (wasOpen) {
            session++;
            if (changed) {
                changed = false;
                emit('saved');
            }
        }
        if (isOpen !== wasOpen) {
            syncDialog();
        }
    },
);

onMounted(() => {
    window.addEventListener('keydown', handleKeydown);
    if (props.modelValue) {
        syncDialog();
    }
});

onBeforeUnmount(() => {
    session++;
    window.removeEventListener('keydown', handleKeydown);
    document.body.style.overflow = '';
});
</script>

<template>
    <dialog
        ref="dialogRef"
        class="app-result"
        aria-label="Risultato"
        data-test="product-result"
        @cancel.self.prevent="close"
        @close.self="close"
    >
        <div v-if="modelValue" class="app-result-page">
            <header class="flex items-center justify-between">
                <button type="button" class="app-icon-btn -ms-2 text-xl" aria-label="Chiudi" @click="close">✕</button>
            </header>

            <div class="app-result-stage">
                <img
                    src="/img/mascot-cutout.webp"
                    alt=""
                    width="300"
                    height="449"
                    class="app-result-mascot"
                    :class="{
                        'app-result-mascot--gloomy': status === 'error' || isGloomy,
                        'motion-safe:animate-bounce': status === 'loading',
                    }"
                />
            </div>

            <div class="text-center" role="status">
                <h2 class="font-display text-4xl font-extrabold leading-tight outline-none" tabindex="-1" autofocus data-test="result-title">{{ heading.title }}</h2>
                <p class="mt-1 text-balance text-base font-medium" data-test="result-text">{{ heading.text }}</p>
            </div>

            <template v-if="status === 'error'">
                <button type="button" class="app-result-main-button" data-test="retry" @click="lookup">Riprova</button>
                <button type="button" class="app-result-link" data-test="enter-manually" @click="enterManually">Scrivo io il nome</button>
            </template>

            <template v-else-if="status === 'ready'">
                <div class="app-result-card">
                    <ProductImage :src="imageUrl" :alt="name ? `Immagine di ${name}` : 'Immagine prodotto'" />
                    <div class="min-w-0 flex-1">
                        <p v-if="name" class="line-clamp-2 break-words font-semibold leading-snug" data-test="product-name">{{ name }}</p>
                        <input
                            v-else
                            v-model="nameDraft"
                            type="text"
                            maxlength="255"
                            autocomplete="off"
                            enterkeyhint="done"
                            aria-label="Nome del prodotto"
                            placeholder="Nome del prodotto"
                            class="app-input"
                            data-test="product-name-input"
                            @keydown.enter="$event.target.blur()"
                        />
                        <p class="mt-1 text-sm text-soft" data-test="product-details">{{ authorLine || barcode }}</p>
                    </div>
                </div>

                <div class="flex flex-col gap-2">
                    <div role="group" aria-label="Il tuo voto" class="grid grid-cols-4 gap-2">
                        <button
                            v-for="option in RATINGS"
                            :key="option.value"
                            type="button"
                            class="app-result-vote"
                            :class="{ 'app-result-vote--active': vote.rating === option.value }"
                            :aria-pressed="vote.rating === option.value"
                            :aria-disabled="!canVote"
                            :data-value="option.value"
                            @click="chooseVote(option.value)"
                        >
                            <span class="text-3xl leading-none" aria-hidden="true">{{ option.emoji }}</span>
                            <span class="text-sm font-semibold">{{ option.label }}</span>
                        </button>
                    </div>

                    <div class="flex min-h-[2.75rem] items-center justify-center text-center text-sm" aria-live="polite">
                        <p v-if="error" class="app-error-text" data-test="result-error">{{ error }}</p>
                        <p v-else-if="saving">Salvo…</p>
                        <p v-else-if="undoVote" data-test="vote-saved">
                            {{ undoVote.rating ? 'Voto cambiato!' : 'Voto salvato!' }}
                            <button type="button" class="app-result-link" data-test="undo" @click="undo">Annulla</button>
                        </p>
                        <p v-else-if="vote.rating">Cambiato idea? Tocca un altro voto</p>
                        <button
                            v-else-if="!name && canEditBarcode"
                            type="button"
                            class="app-result-link"
                            data-test="edit-barcode"
                            @click="editBarcode"
                        >
                            Codice sbagliato?
                        </button>
                    </div>
                </div>

                <button type="button" class="app-result-main-button" data-test="result-close" @click="close">{{ closeLabel }}</button>
            </template>
        </div>
    </dialog>
</template>
