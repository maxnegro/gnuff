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

// Le props aggiornate arrivano con la risposta: il server rimanda alla pagina corrente
function changeActiveList(listId) {
    if (listId === activeList.value?.id) {
        return;
    }

    router.post(`/lists/${listId}/active`, {}, { preserveScroll: true });
}
import { onBeforeUnmount } from 'vue';
import AppIcon from '@/Components/AppIcon.vue';
import AppToast from '@/Components/AppToast.vue';
import ApplicationLogo from '@/Components/ApplicationLogo.vue';
import Dropdown from '@/Components/Dropdown.vue';
import DropdownLink from '@/Components/DropdownLink.vue';
import NavLink from '@/Components/NavLink.vue';
import { Link } from '@inertiajs/vue3';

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
    { routeName: 'dashboard', label: 'Dashboard', icon: 'home' },
    { routeName: 'scanner', label: 'Scanner', icon: 'scan' },
    { routeName: 'product.list', label: 'Prodotti', icon: 'box' },
    { routeName: 'lists.index', label: 'Liste', icon: 'list' },
];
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
                    <div class="flex shrink-0">
                        <!-- Logo -->
                        <div class="flex shrink-0 items-center">
                            <Link :href="route('dashboard')">
                                <div class="app-logo-badge">
                                    <ApplicationLogo class="block h-9 w-auto fill-current" />
                                </div>
                            </Link>
                        </div>

                        <!-- Navigation Links -->
                        <div class="hidden space-x-4 sm:-my-px sm:ms-6 sm:flex lg:ms-10 lg:space-x-8">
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

                    <div class="ms-3 flex min-w-0 items-center gap-2">
                        <!-- Lista attiva -->
                        <Dropdown v-if="allLists.length" align="right" width="48" class="min-w-0">
                            <template #trigger>
                                <button type="button" class="app-list-pill" data-test="list-pill">
                                    <span class="sr-only font-medium lg:not-sr-only">Lista attiva:</span>
                                    <span class="truncate">{{ activeList?.name || 'Lista' }}</span>
                                    <AppIcon name="chevron-down" class="h-4 w-4" />
                                </button>
                            </template>

                            <template #content>
                                <div class="max-h-[60dvh] overflow-y-auto" data-test="list-menu">
                                    <button
                                        v-for="list in allLists"
                                        :key="list.id"
                                        type="button"
                                        class="app-dropdown-link justify-between gap-3"
                                        :class="{ 'font-semibold': list.id === activeList?.id }"
                                        :aria-current="list.id === activeList?.id ? 'true' : undefined"
                                        @click="changeActiveList(list.id)"
                                    >
                                        <span class="min-w-0 break-words">{{ list.name }}</span>
                                        <AppIcon v-if="list.id === activeList?.id" name="check" />
                                    </button>
                                </div>
                            </template>
                        </Dropdown>

                        <!-- Menu utente -->
                        <Dropdown align="right" width="48" class="shrink-0">
                            <template #trigger>
                                <button type="button" aria-label="Menu utente" class="app-button-secondary px-3 text-xs sm:px-4 sm:text-sm">
                                    <span class="max-w-[5rem] truncate sm:max-w-[5rem] lg:max-w-[10rem]">{{ $page.props.auth.user.name }}</span>
                                    <AppIcon name="chevron-down" class="-me-0.5 hidden h-4 w-4 sm:block" />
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
                <AppIcon :name="item.icon" class="h-6 w-6" />
                <span>
                    {{ item.label }}
                    <span v-if="item.routeName === 'lists.index' && pendingInvitations" class="app-badge" data-test="invitations-badge" :aria-label="`${pendingInvitations} inviti in attesa`">{{ pendingInvitations }}</span>
                </span>
            </Link>
        </nav>
    </div>
</template>
