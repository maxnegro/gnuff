<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import axios from 'axios';
import { usePage } from '@inertiajs/vue3';
import AppIcon from '@/Components/AppIcon.vue';
import AppConfirmModal from '@/Components/AppConfirmModal.vue';
import ProductEditForm from '@/Components/ProductEditForm.vue';
import ProductImage from '@/Components/ProductImage.vue';
import { apiErrorMessage, lookupErrorMessage } from '@/utils/apiErrors';
import { formatDate } from '@/utils/dates';
import { refreshOfflineCopy, rememberProduct, savedVotes } from '@/utils/offline';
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
const savedAt = ref(null); // Valorizzato se il voto viene dalla copia salvata nel browser
const error = ref('');
const menuOpen = ref(false);
const editing = ref(false);
const confirmingRemoval = ref(false);
const editFormRef = ref(null);
let changed = false;
// Se il voto è già salvato qui, con poca linea non vale la pena aspettare di più
const LOOKUP_TIMEOUT_MS = 2500;
// Cambia a ogni apertura e chiusura: le risposte arrivate dopo non riguardano più ciò che si vede
let session = 0;

const currentRating = computed(() => findRating(vote.value.rating));
const canVote = computed(() => !saving.value && Boolean(name.value || nameDraft.value.trim()));
// Il voto da mostrare in grande: non c'è finché si cerca, si modifica o manca
const verdict = computed(() => (status.value === 'ready' && !editing.value ? currentRating.value : null));

const heading = computed(() => {
    if (status.value === 'loading') {
        return { title: 'Codice letto, cerco…', text: 'Un attimo di pazienza.' };
    }
    if (status.value === 'error') {
        return { title: 'Uffa!', text: error.value };
    }
    if (!name.value) {
        // Nemmeno Open Food Facts lo conosce
        return { title: UNRATED.title, text: 'Non so come si chiama: scrivilo tu e dagli un voto.' };
    }

    const copy = currentRating.value ?? UNRATED;

    return { title: copy.title, text: copy.text };
});

const savedMessage = computed(() => {
    if (!vote.value.rating) {
        return 'Valutazione rimossa.';
    }

    return undoVote.value?.rating ? 'Voto cambiato!' : 'Voto salvato!';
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
    savedAt.value = null;
    saving.value = false;
    error.value = '';
    menuOpen.value = false;
    editing.value = false;
    confirmingRemoval.value = false;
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

async function fetchInTime() {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), LOOKUP_TIMEOUT_MS);
    });
    try {
        return await Promise.race([fetchProduct(), timeout]);
    } finally {
        clearTimeout(timer);
    }
}

const activeListId = () => page.props.active_list?.id;

function updateOfflineCopy() {
    rememberProduct(activeListId(), {
        barcode: barcode.value,
        name: name.value,
        image_url: imageUrl.value,
        rating: vote.value.rating,
        rating_id: vote.value.id,
        author_name: vote.value.author,
        rated_at: vote.value.ratedAt,
    });
}

async function lookup() {
    const current = session;
    status.value = 'loading';
    error.value = '';
    const votes = savedVotes(activeListId());
    const saved = votes?.products.find((product) => product.barcode === barcode.value);

    try {
        const data = await (saved ? fetchInTime() : fetchProduct());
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
        if (current !== session) {
            return;
        }
        if (saved) {
            name.value = saved.name;
            imageUrl.value = saved.image_url || '';
            vote.value = { rating: saved.rating, id: saved.rating_id, author: saved.author_name || '', ratedAt: saved.rated_at };
            savedAt.value = votes.savedAt;
            status.value = 'ready';
            return;
        }
        error.value = votes && !e.response
            ? 'Non riesco a collegarmi. Tra i voti salvati qui, questo prodotto non c\'è.'
            : lookupErrorMessage(e);
        status.value = 'error';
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
            savedAt.value = null;
            updateOfflineCopy();
        } else {
            refreshOfflineCopy(activeListId(), { afterChange: true });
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

function removeVote() {
    confirmingRemoval.value = false;
    const previous = vote.value;

    return save(async (isCurrent) => {
        await axios.delete(`/api/rate/${previous.id}`);
        if (isCurrent()) {
            vote.value = emptyVote();
            undoVote.value = previous;
        }
    }, 'Valutazione non rimossa. Riprova.');
}

function startEditing() {
    menuOpen.value = false;
    editing.value = true;
}

function handleImageSaved(url) {
    imageUrl.value = url || '';
    changed = true;
    updateOfflineCopy();
}

function handleProductSaved(product) {
    name.value = product.name;
    handleImageSaved(product.imageUrl);
    editing.value = false;
}

/**
 * ESC e tasto Indietro di Android: chiudono solo ciò che sta davanti.
 */
function goBack() {
    if (editFormRef.value?.closeCrop()) {
        return;
    }

    const open = [menuOpen, editing].find((state) => state.value);
    if (open) {
        open.value = false;
    } else {
        close();
    }
}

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
    // Modal.vue blocca ESC su tutta la pagina, quindi il <dialog> non si chiude da solo.
    // La conferma si chiude da sé
    if (event.key === 'Escape' && props.modelValue && !confirmingRemoval.value) {
        event.preventDefault();
        goBack();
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
    // In cattura, prima che Modal.vue chiuda la conferma
    window.addEventListener('keydown', handleKeydown, true);
    if (props.modelValue) {
        syncDialog();
    }
});

onBeforeUnmount(() => {
    session++;
    window.removeEventListener('keydown', handleKeydown, true);
    document.body.style.overflow = '';
});
</script>

<template>
    <dialog
        ref="dialogRef"
        class="app-result"
        aria-label="Risultato"
        data-test="product-result"
        @cancel.self.prevent="goBack"
        @close.self="close"
        @click.self="goBack"
    >
        <div v-if="modelValue" class="app-result-page">
            <section
                class="app-result-hero"
                :class="{
                    'app-result-hero--plain': editing,
                    'app-result-hero--with-card': status === 'ready' && !editing,
                }"
                :data-rating="verdict?.value"
            >
                <header class="flex items-center justify-between">
                    <button type="button" class="app-icon-btn -ms-2" aria-label="Chiudi" @click="close"><AppIcon name="close" /></button>
                    <div v-if="status === 'ready' && name && !editing" class="relative">
                        <button
                            type="button"
                            class="app-icon-btn -me-2"
                            aria-label="Altre azioni"
                            :aria-expanded="menuOpen"
                            data-test="result-menu"
                            @click="menuOpen = !menuOpen"
                        >
                            <AppIcon name="more" class="h-6 w-6 [stroke-width:3.5]" />
                        </button>
                        <template v-if="menuOpen">
                            <div class="fixed inset-0 z-10" data-test="menu-backdrop" @click="menuOpen = false" />
                            <div class="app-dropdown-content absolute right-0 z-20 w-56 overflow-hidden rounded-2xl py-1 shadow-lg">
                                <button type="button" class="app-dropdown-link" data-test="edit-product" @click="startEditing">Modifica nome o foto</button>
                                <button
                                    v-if="vote.id"
                                    type="button"
                                    class="app-dropdown-link"
                                    data-test="remove-rating"
                                    :disabled="saving"
                                    @click="menuOpen = false; confirmingRemoval = true"
                                >
                                    Rimuovi valutazione
                                </button>
                            </div>
                        </template>
                    </div>
                </header>

                <div v-if="!editing" class="app-result-message" role="status">
                    <span v-if="verdict" class="app-result-emoji" aria-hidden="true">{{ verdict.emoji }}</span>
                    <div v-else class="app-result-stage">
                        <img
                            src="/img/mascot-cutout.webp"
                            alt=""
                            width="300"
                            height="449"
                            class="app-result-mascot"
                            :class="{ 'motion-safe:animate-bounce': status === 'loading' }"
                        />
                    </div>
                    <h2
                        class="font-display font-extrabold outline-none"
                        :class="verdict ? 'app-result-verdict' : 'text-4xl leading-tight'"
                        tabindex="-1"
                        autofocus
                        data-test="result-title"
                    >
                        {{ heading.title }}
                    </h2>
                    <p class="max-w-[16rem] text-balance text-lg font-medium leading-snug" data-test="result-text">{{ heading.text }}</p>
                </div>
            </section>

            <ProductEditForm
                v-if="editing"
                ref="editFormRef"
                :barcode="barcode"
                :name="name"
                :image-url="imageUrl"
                @saved="handleProductSaved"
                @image-saved="handleImageSaved"
                @cancel="editing = false"
            />

            <template v-else>
                <template v-if="status === 'error'">
                    <button type="button" class="app-result-main-button" data-test="retry" @click="lookup">Riprova</button>
                    <button type="button" class="app-result-link" data-test="enter-manually" @click="enterManually">Scrivo io il nome</button>
                </template>

                <template v-else-if="status === 'ready'">
                    <div class="app-result-card app-result-card--product">
                        <img
                            v-if="verdict"
                            :src="`/img/mascot-${verdict.value}.webp`"
                            alt=""
                            width="379"
                            height="480"
                            class="app-result-sitting-mascot"
                            data-test="result-mascot"
                        />
                        <ProductImage
                            :src="imageUrl"
                            :alt="name ? `Immagine di ${name}` : 'Immagine prodotto'"
                            img-class="app-result-photo"
                        />
                        <div class="min-w-0 flex-1">
                            <p
                                v-if="name"
                                class="break-words font-bold leading-tight"
                                :class="name.length > 60 ? 'text-base' : 'text-xl'"
                                data-test="product-name"
                            >
                                {{ name }}
                            </p>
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
                                {{ savedMessage }}
                                <button type="button" class="app-result-link" data-test="undo" @click="undo">Annulla</button>
                            </p>
                            <p v-else-if="savedAt" data-test="saved-vote">Non riesco a collegarmi: questo è il voto salvato qui, {{ formatDate(savedAt) }}.</p>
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
            </template>
        </div>

        <AppConfirmModal
            :show="confirmingRemoval"
            title="Rimuovere la valutazione?"
            confirm-label="Rimuovi"
            @confirm="removeVote"
            @cancel="confirmingRemoval = false"
        >
            {{ page.props.active_list_is_shared ? 'Sparisce per tutti quelli che usano questa lista.' : 'Il prodotto torna tra quelli mai valutati.' }}
        </AppConfirmModal>
    </dialog>
</template>
