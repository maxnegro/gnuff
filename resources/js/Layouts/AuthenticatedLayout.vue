<script setup>
import { ref, computed } from 'vue';
import { usePage, router } from '@inertiajs/vue3';

const page = usePage();
const allLists = computed(() => {
    // Unifica owned e shared come in ProductList/Index.vue
    const owned = page.props.owned || [];
    const shared = page.props.shared || [];
    const all = [...owned, ...shared];
    const seen = new Set();
    return all.filter(l => {
        if (seen.has(l.id)) return false;
        seen.add(l.id);
        return true;
    });
});
const pendingInvitations = computed(() => page.props.pending_invitations_count || 0);
const activeList = computed(() => page.props.active_list || null);
const activeListId = ref(activeList.value ? activeList.value.id : null);

// Sincronizza activeListId con la lista attiva server-side
import { watch } from 'vue';
watch(
    () => page.props.active_list,
    (newActive) => {
        activeListId.value = newActive ? newActive.id : null;
    }
);

// Aggiorna la lista attiva lato server e aggiorna la pagina
async function changeActiveList(listId) {
    // Un eventuale "Annulla" ancora visibile agirebbe sulla nuova lista
    clearToast();
    router.post(`/lists/${listId}/active`, {}, {
        preserveScroll: true,
        onSuccess: () => {
            // Inertia aggiornerà le props, quindi aggiorniamo anche il v-model
            activeListId.value = listId;
        }
    });
}
import { onBeforeUnmount } from 'vue';
import AppToast from '@/Components/AppToast.vue';
import ApplicationLogo from '@/Components/ApplicationLogo.vue';
import Dropdown from '@/Components/Dropdown.vue';
import DropdownLink from '@/Components/DropdownLink.vue';
import Modal from '@/Components/Modal.vue';
import NavLink from '@/Components/NavLink.vue';
import { Link } from '@inertiajs/vue3';
import { useToast } from '@/composables/useToast';

const { clear: clearToast } = useToast();

const showListSheet = ref(false);
const navProgress = ref(0);
const isNavigating = ref(false);

const unbindStart = router.on?.('start', () => {
    isNavigating.value = true;
    navProgress.value = 25;
});
const unbindProgress = router.on?.('progress', (event) => {
    if (event.detail?.progress?.percentage) {
        navProgress.value = event.detail.progress.percentage;
    }
});
const unbindFinish = router.on?.('finish', () => {
    navProgress.value = 100;
    setTimeout(() => {
        isNavigating.value = false;
        navProgress.value = 0;
    }, 180);
});

onBeforeUnmount(() => {
    unbindStart?.();
    unbindProgress?.();
    unbindFinish?.();
});

const navItems = [
    { routeName: 'dashboard', label: 'Dashboard', icon: '🏠' },
    { routeName: 'scanner', label: 'Scanner', icon: '📷' },
    { routeName: 'product.list', label: 'Prodotti', icon: '📦' },
    { routeName: 'lists.index', label: 'Liste', icon: '📋' },
];

function selectMobileList(listId) {
    changeActiveList(listId);
    showListSheet.value = false;
}
</script>

<template>
    <div class="app-shell">
        <AppToast />
        <div
            v-if="isNavigating"
            class="app-progress-bar"
            role="progressbar"
            aria-label="Caricamento pagina"
            :style="{ width: `${navProgress}%` }"
        />
        <nav class="app-nav sticky top-0 z-40">
            <!-- Primary Navigation Menu -->
            <div class="app-frame">
                <div class="flex h-16 justify-between">
                    <div class="flex">
                        <!-- Logo -->
                        <div class="flex shrink-0 items-center">
                            <Link :href="route('dashboard')">
                                <div class="app-logo-badge">
                                    <ApplicationLogo class="block h-9 w-auto fill-current text-primary-700" />
                                </div>
                            </Link>
                        </div>

                        <!-- Navigation Links -->
                        <div class="hidden space-x-8 sm:-my-px sm:ms-10 sm:flex">
                            <NavLink
                                v-for="item in navItems"
                                :key="item.routeName"
                                :href="route(item.routeName)"
                                :active="route().current(item.routeName)"
                            >
                                {{ item.label }}
                                <span v-if="item.routeName === 'lists.index' && pendingInvitations" class="app-badge ms-2" :aria-label="`${pendingInvitations} inviti in attesa`">{{ pendingInvitations }}</span>
                            </NavLink>
                        </div>
                    </div>

                    <div class="hidden sm:ms-6 sm:flex sm:items-center">
                        <!-- Settings Dropdown -->
                        <div class="relative ms-3">
                            <Dropdown align="right" width="48">
                                <template #trigger>
                                    <span class="inline-flex rounded-md">
                                        <button type="button"
                                            class="app-button-secondary rounded-full px-3 py-2 text-sm font-medium leading-4">
                                            {{ $page.props.auth.user.name }}

                                            <svg class="-me-0.5 ms-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg"
                                                viewBox="0 0 20 20" fill="currentColor">
                                                <path fill-rule="evenodd"
                                                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                    clip-rule="evenodd" />
                                            </svg>
                                        </button>
                                    </span>
                                </template>

                                <template #content>
                                    <DropdownLink :href="route('profile.edit')">
                                        Profilo
                                    </DropdownLink>
                                    <DropdownLink :href="route('logout')" method="post" as="button">
                                        Esci
                                    </DropdownLink>
                                </template>
                            </Dropdown>
                        </div>
                    </div>

                    <!-- Mobile Top Controls: Active List Pill + User Menu -->
                    <div class="flex items-center gap-2 sm:hidden">
                        <button
                            v-if="allLists.length"
                            type="button"
                            data-test="mobile-list-pill"
                            class="app-list-pill"
                            @click="showListSheet = true"
                        >
                            <span class="truncate">{{ activeList?.name || 'Lista' }}</span>
                            <span aria-hidden="true">▾</span>
                        </button>

                        <Dropdown align="right" width="48">
                            <template #trigger>
                                <button
                                    type="button"
                                    aria-label="Menu utente"
                                    class="app-button-secondary rounded-full px-3 py-1.5 text-xs font-semibold"
                                >
                                    {{ $page.props.auth.user.name }}
                                </button>
                            </template>

                            <template #content>
                                <DropdownLink :href="route('profile.edit')">
                                    Profilo
                                </DropdownLink>
                                <DropdownLink :href="route('logout')" method="post" as="button">
                                    Esci
                                </DropdownLink>
                            </template>
                        </Dropdown>
                    </div>
                </div>
            </div>
        </nav>

        <!-- Barra selezione lista attiva (desktop) -->
        <div class="app-frame hidden sm:block">
            <div class="app-surface-soft rounded-3xl px-6 py-4 sm:px-8 mt-2">
                <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                    <div class="flex items-center gap-3">
                        <span class="text-sm font-semibold text-app">Lista attiva:</span>
                        <select v-model="activeListId" @change="e => changeActiveList(e.target.value)"
                            class="app-select min-w-[11rem] pr-8 text-sm">
                            <option v-for="list in allLists" :key="list.id" :value="list.id">
                                {{ list.name }}
                            </option>
                        </select>
                    </div>
                </div>
            </div>
        </div>

        <!-- Bottom Sheet selezione lista attiva (mobile) -->
        <Modal :show="showListSheet" max-width="sm" @close="showListSheet = false">
            <div class="p-6" data-test="mobile-list-sheet">
                <h2 class="text-lg font-semibold">Seleziona lista attiva</h2>
                <div class="mt-4 space-y-2">
                    <button
                        v-for="list in allLists"
                        :key="list.id"
                        type="button"
                        class="flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold transition"
                        :class="list.id === activeListId ? 'app-button-primary' : 'app-button-secondary'"
                        @click="selectMobileList(list.id)"
                    >
                        <span class="truncate">{{ list.name }}</span>
                        <span v-if="list.id === activeListId" aria-hidden="true">✓</span>
                    </button>
                </div>
            </div>
        </Modal>

        <div class="app-shell pb-10">
            <!-- Page Heading -->
            <header class="app-frame" v-if="$slots.header">
                <div class="app-panel px-6 py-6 sm:px-8">
                    <slot name="header" />
                </div>
            </header>

            <!-- Page Content -->
            <main class="app-frame pb-20 sm:pb-0">
                <slot />
            </main>
        </div>

        <!-- Mobile Bottom Navigation -->
        <nav class="app-bottom-nav" aria-label="Navigazione mobile" data-test="bottom-nav">
            <Link
                v-for="item in navItems"
                :key="item.routeName"
                :href="route(item.routeName)"
                class="app-bottom-nav-item"
                :class="{ 'app-bottom-nav-item--active': route().current(item.routeName) }"
            >
                <span class="text-lg leading-none" aria-hidden="true">{{ item.icon }}</span>
                <span>
                    {{ item.label }}
                    <span v-if="item.routeName === 'lists.index' && pendingInvitations" class="app-badge" data-test="invitations-badge" :aria-label="`${pendingInvitations} inviti in attesa`">{{ pendingInvitations }}</span>
                </span>
            </Link>
        </nav>
    </div>
</template>
