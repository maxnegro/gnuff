<template>
  <div class="app-page-stack mx-auto flex max-w-2xl flex-col gap-5">
    <Head title="Liste" />
    <div class="flex items-center justify-between gap-3">
      <h1 class="app-page-title">Liste</h1>
      <button type="button" class="app-button-secondary" data-test="new-list" @click="openCreation"><AppIcon name="plus" /> Nuova</button>
    </div>

    <section v-if="invitations.length" class="app-panel app-panel-pad flex flex-col gap-4" aria-label="Inviti ricevuti">
      <div v-for="inv in invitations" :key="inv.list_id" class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p><strong class="font-semibold">{{ inv.owner_name }}</strong> ti invita nella lista <strong class="font-semibold">{{ inv.list_name }}</strong></p>
        <div class="flex gap-2">
          <button type="button" class="app-button-primary" @click="acceptInvite(inv)">Accetta</button>
          <button type="button" class="app-button-secondary" @click="declineInvite(inv)">Rifiuta</button>
        </div>
      </div>
    </section>

    <section v-if="activeList" class="app-hero relative mt-10 flex flex-col gap-3" data-test="active-list">
      <img src="/img/mascot-cutout.webp" alt="" width="300" height="449" class="absolute -top-[4.6rem] right-[45%] h-[5.6rem] w-auto" />
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm font-semibold">In uso adesso</p>
          <h2 class="break-words font-display text-3xl font-extrabold leading-tight">{{ activeList.name }}</h2>
          <p data-test="product-count">{{ productCountLabel(activeList.products_count) }}</p>
        </div>
        <Dropdown align="right" width="48">
            <template #trigger>
                <button type="button" class="app-icon-btn" :aria-label="`Altre azioni per ${activeList.name}`" data-test="list-menu-trigger">
                    <AppIcon name="more" class="h-6 w-6 [stroke-width:3.5]" />
                </button>
            </template>
            <template #content>
                <template v-if="isOwner(activeList)">
                    <button type="button" class="app-dropdown-link" @click="renamingList = activeList">Rinomina</button>
                    <button type="button" class="app-dropdown-link text-danger" @click="deletingList = activeList">Elimina</button>
                </template>
                <button v-else type="button" class="app-dropdown-link" @click="removingMember = { list: activeList, member: user }">Esci dalla lista</button>
            </template>
        </Dropdown>
      </div>
      <ul class="flex flex-col rounded-2xl bg-white px-4 py-1" aria-label="Chi la usa">
        <li v-for="member in activeList.users || []" :key="member.id" class="flex min-h-[2.75rem] items-center gap-3">
          <span class="app-avatar" aria-hidden="true">{{ member.name.charAt(0) }}</span>
          <span class="min-w-0 flex-1 py-1.5 leading-tight">
            <span class="block truncate">{{ member.id === user.id ? `${member.name} (tu)` : member.name }}</span>
            <span v-if="member.id === activeList.owner_id" class="text-xs text-soft">Ha creato la lista</span>
          </span>
          <button
            v-if="isOwner(activeList) && member.id !== activeList.owner_id"
            type="button"
            class="app-icon-btn -me-3"
            data-test="remove-member"
            :aria-label="`Rimuovi ${member.name} dalla lista`"
            @click="removingMember = { list: activeList, member }"
          ><AppIcon name="close" class="h-4 w-4" /></button>
        </li>
        <li v-for="invited in activeList.invited_users || []" :key="`invited-${invited.id}`" class="flex min-h-[2.75rem] items-center gap-3">
          <span class="app-avatar" aria-hidden="true">{{ invited.email.charAt(0).toUpperCase() }}</span>
          <span class="min-w-0 flex-1 truncate">{{ invited.email }}</span>
          <span class="text-sm text-soft">In attesa</span>
          <button
            type="button"
            class="app-icon-btn -me-3"
            data-test="withdraw-invitation"
            :aria-label="`Ritira l'invito a ${invited.email}`"
            @click="withdrawInvitation(activeList, invited)"
          ><AppIcon name="close" class="h-4 w-4" /></button>
        </li>
      </ul>
      <button v-if="isOwner(activeList)" type="button" class="app-button-secondary" data-test="invite" @click="openInvitation"><AppIcon name="plus" /> Invita qualcuno</button>
    </section>

    <section v-if="otherLists.length" class="flex flex-col gap-3">
      <h2 class="text-lg font-semibold">{{ activeList ? 'Altre liste' : 'Le tue liste' }}</h2>
      <div class="app-panel app-product-rows">
        <div v-for="list in otherLists" :key="list.id" class="app-product-row" data-test="other-list">
          <div class="min-w-0 flex-1">
            <p class="break-words font-semibold">{{ list.name }}</p>
            <p class="text-sm text-soft" data-test="product-count">{{ productCountLabel(list.products_count) }}</p>
          </div>
          <button type="button" class="app-button-secondary px-4" :aria-label="`Usa la lista ${list.name}`" @click="activateList(list)">Usa</button>
          <Dropdown align="right" width="48">
              <template #trigger>
                  <button type="button" class="app-icon-btn" :aria-label="`Altre azioni per ${list.name}`" data-test="list-menu-trigger">
                      <AppIcon name="more" class="h-6 w-6 [stroke-width:3.5]" />
                  </button>
              </template>
              <template #content>
                  <template v-if="isOwner(list)">
                      <button type="button" class="app-dropdown-link" @click="renamingList = list">Rinomina</button>
                      <button type="button" class="app-dropdown-link text-danger" @click="deletingList = list">Elimina</button>
                  </template>
                  <button v-else type="button" class="app-dropdown-link" @click="removingMember = { list: list, member: user }">Esci dalla lista</button>
              </template>
          </Dropdown>
        </div>
      </div>
    </section>

    <section v-if="!lists.length" class="app-hero app-hero--message">
      <div class="app-result-message">
        <img src="/img/mascot-cutout.webp" alt="" width="300" height="449" class="h-32 w-auto" />
        <h2 class="font-display text-4xl font-extrabold leading-tight">Nessuna lista</h2>
        <p class="max-w-[18rem] text-balance text-lg font-medium leading-snug">Creane una per iniziare a ricordare i tuoi voti.</p>
      </div>
      <button type="button" class="app-result-main-button" @click="openCreation">Nuova lista</button>
    </section>

    <AppInputModal
      :show="creatingList"
      title="Nuova lista"
      placeholder="Nome della lista"
      confirm-label="Crea"
      :error="inputError"
      @confirm="createList"
      @cancel="creatingList = false"
    />

    <AppInputModal
      :show="Boolean(invitingList)"
      :title="`Invita in ${invitingList?.name}`"
      type="email"
      placeholder="Email di chi vuoi invitare"
      confirm-label="Invita"
      :error="inputError"
      @confirm="inviteUser"
      @cancel="invitingList = null"
    />

    <AppInputModal
      :show="Boolean(renamingList)"
      title="Rinomina lista"
      placeholder="Nuovo nome lista..."
      :initial-value="renamingList?.name || ''"
      @confirm="confirmRenameList"
      @cancel="renamingList = null"
    />

    <AppConfirmModal
      :show="Boolean(deletingList)"
      title="Elimina lista"
      confirm-label="Elimina"
      @confirm="confirmDeleteList"
      @cancel="deletingList = null"
    >
      Sei sicuro di voler eliminare la lista <strong>{{ deletingList?.name }}</strong>? L'operazione non è reversibile.
    </AppConfirmModal>

    <AppConfirmModal
      :show="Boolean(removingMember)"
      :title="isLeaving ? 'Esci dalla lista' : 'Rimuovi membro'"
      :confirm-label="isLeaving ? 'Esci' : 'Rimuovi'"
      @confirm="confirmRemoveMember"
      @cancel="removingMember = null"
    >
      <template v-if="isLeaving">Vuoi uscire da <strong>{{ removingMember?.list.name }}</strong>?</template>
      <template v-else>Vuoi rimuovere <strong>{{ removingMember?.member.name }}</strong> da <strong>{{ removingMember?.list.name }}</strong>?</template>
      Le valutazioni già inserite restano nella lista. Per rientrare servirà un nuovo invito.
    </AppConfirmModal>
  </div>
</template>

<script setup>
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
defineOptions({ layout: AuthenticatedLayout });
import { ref, computed } from 'vue';
import { Head, usePage, router } from '@inertiajs/vue3';
import AppIcon from '@/Components/AppIcon.vue';
import AppConfirmModal from '@/Components/AppConfirmModal.vue';
import AppInputModal from '@/Components/AppInputModal.vue';
import Dropdown from '@/Components/Dropdown.vue';
import { useToast } from '@/composables/useToast';

const { show: showNotification } = useToast();

const page = usePage();
const user = computed(() => page.props.user || page.props.auth.user);
const lists = computed(() => {
  const all = [ ...(page.props.owned || []), ...(page.props.shared || []) ];
  const seen = new Set();
  return all.filter(l => {
    if (seen.has(l.id)) return false;
    seen.add(l.id);
    return true;
  });
});
const invitations = computed(() => page.props.invitations || []);
// La lista attiva condivisa con ogni pagina non ha membri e inviti: li prende da qui
const activeList = computed(() => lists.value.find((list) => list.id === page.props.active_list?.id) ?? null);
const otherLists = computed(() => lists.value.filter((list) => list !== activeList.value));
const isOwner = (list) => list.owner_id === user.value.id;
const creatingList = ref(false);
const invitingList = ref(null);
const inputError = ref(''); // Dentro la finestra: un toast resterebbe coperto
const renamingList = ref(null);
const deletingList = ref(null);
const removingMember = ref(null); // { list, member }: se member è l'utente corrente, sta uscendo
const isLeaving = computed(() => removingMember.value?.member.id === user.value.id);

function productCountLabel(count) {
  if (!count) return 'Nessun prodotto valutato';
  return count === 1 ? '1 prodotto valutato' : `${count} prodotti valutati`;
}

function openCreation() {
  inputError.value = '';
  creatingList.value = true;
}

function openInvitation() {
  inputError.value = '';
  invitingList.value = activeList.value;
}

function createList(name) {
  router.post('/lists', { name }, {
    onSuccess: () => {
      creatingList.value = false;
      showNotification('Lista creata!');
    },
    onError: (errors) => { inputError.value = errors.name || 'Non riesco a creare la lista. Riprova.'; }
  });
}

function activateList(list) {
  router.post(`/lists/${list.id}/active`, {}, {
    onError: () => showNotification('Non riesco a cambiare lista', 'error')
  });
}

function confirmRenameList(newName) {
  const list = renamingList.value;
  renamingList.value = null;
  if (!list || !newName || newName === list.name) return;
  router.put(`/lists/${list.id}`, { name: newName }, {
    onSuccess: () => showNotification('Lista rinominata!'),
    onError: () => showNotification('Errore nella rinomina', 'error')
  });
}

function confirmDeleteList() {
  const list = deletingList.value;
  deletingList.value = null;
  if (!list) return;
  router.delete(`/lists/${list.id}`, {
    onSuccess: () => showNotification('Lista eliminata!'),
    onError: () => showNotification('Errore nella cancellazione', 'error')
  });
}

function confirmRemoveMember() {
  if (!removingMember.value) return;
  const { list, member } = removingMember.value;
  const message = isLeaving.value ? 'Hai lasciato la lista!' : 'Membro rimosso!';
  removingMember.value = null;
  router.delete(`/lists/${list.id}/members/${member.id}`, {
    onSuccess: () => showNotification(message),
    onError: () => showNotification('Operazione non riuscita', 'error')
  });
}

function withdrawInvitation(list, invited) {
  router.delete(`/lists/${list.id}/invitations/${invited.id}`, {
    onSuccess: () => showNotification('Invito ritirato!'),
    onError: () => showNotification('Errore nel ritiro dell\'invito', 'error')
  });
}

function inviteUser(email) {
  router.post(`/lists/${invitingList.value.id}/invite`, { email }, {
    onSuccess: () => {
      invitingList.value = null;
      showNotification('Invito inviato!');
    },
    onError: (errors) => { inputError.value = errors.email || 'Non riesco a mandare l\'invito. Riprova.'; }
  });
}

function acceptInvite(inv) {
  router.post(`/lists/${inv.list_id}/accept`, {}, {
    onSuccess: () => showNotification('Invito accettato!'),
    onError: () => showNotification('Errore accettazione', 'error')
  });
}

function declineInvite(inv) {
  router.post(`/lists/${inv.list_id}/decline`, {}, {
    onSuccess: () => showNotification('Invito rifiutato!'),
    onError: () => showNotification('Errore rifiuto', 'error')
  });
}
</script>
