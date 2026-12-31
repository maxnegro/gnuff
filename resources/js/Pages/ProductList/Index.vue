<template>
  <div class="app-page-stack space-y-6">
    <Head title="Le mie liste" />
    <section class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="app-page-title">Le mie liste</h1>
      </div>
      <div class="app-surface-soft flex flex-col gap-2 rounded-3xl p-2 sm:flex-row sm:items-center">
        <input v-model="newListName" placeholder="Nuova lista..." aria-label="Nome nuova lista" class="app-input sm:min-w-[16rem]" />
        <button @click="createList" class="btn btn-primary app-button-primary">Crea</button>
      </div>
    </section>
    <div v-if="invitations.length" class="app-panel app-panel-pad">
      <h2 class="mb-3 text-lg font-semibold">Inviti ricevuti</h2>
      <div v-for="inv in invitations" :key="inv.list_id" class="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span>{{ inv.list_name }} da {{ inv.owner_name }}</span>
        <div class="flex gap-2">
          <button @click="acceptInvite(inv)" class="app-button-primary px-3 py-1.5 text-xs">Accetta</button>
          <button @click="declineInvite(inv)" class="app-button-danger px-3 py-1.5 text-xs">Rifiuta</button>
        </div>
      </div>
    </div>
    <div v-if="lists.length === 0" class="app-panel app-empty-state text-center text-soft">
      <AppIcon name="list" class="mx-auto mb-3 h-10 w-10" />
      <p class="text-base font-medium text-app">Nessuna lista presente.</p>
      <p class="mt-1 text-sm">Creane una nuova qui sopra per iniziare a organizzare i tuoi prodotti.</p>
    </div>
    <div v-for="list in lists" :key="list.id" class="app-panel app-panel-pad">
      <div class="flex justify-between items-center mb-2">
        <div>
          <span class="font-bold">{{ list.name }}</span>
          <span v-if="list.owner_id === user.id" class="app-badge ml-2">proprietario</span>
        </div>
        <div class="flex gap-2">
          <button v-if="list.owner_id === user.id" @click="renameList(list)" class="app-button-secondary px-3 py-1.5 text-xs">Rinomina</button>
          <button v-if="list.owner_id === user.id" @click="deleteList(list)" class="app-button-danger px-3 py-1.5 text-xs">Elimina</button>
          <button v-if="list.owner_id !== user.id" type="button" @click="removingMember = { list, member: user }" class="app-button-secondary px-3 py-1.5 text-xs">Esci dalla lista</button>
        </div>
      </div>
      <div class="mb-2 flex flex-wrap items-center gap-2 text-xs text-soft">
        Membri:
        <span v-for="member in list.users || []" :key="member.id" class="app-badge">
          {{ member.name }}
          <button
            v-if="list.owner_id === user.id && member.id !== user.id"
            type="button"
            class="app-badge-remove"
            data-test="remove-member"
            :aria-label="`Rimuovi ${member.name} dalla lista`"
            @click="removingMember = { list, member }"
          ><AppIcon name="close" class="h-4 w-4" /></button>
        </span>
      </div>
      <p class="mb-2 text-sm text-soft" data-test="product-count">{{ productCountLabel(list.products_count) }}</p>
      <div v-if="list.invited_users?.length" class="mb-2 text-xs text-soft" data-test="pending-invitations">
        <div class="flex flex-wrap items-center gap-2">
          In attesa di risposta:
          <span v-for="invited in list.invited_users" :key="invited.id" class="app-badge">
            {{ invited.email }}
            <button
              type="button"
              class="app-badge-remove"
              data-test="withdraw-invitation"
              :aria-label="`Ritira l'invito a ${invited.email}`"
              @click="withdrawInvitation(list, invited)"
            ><AppIcon name="close" class="h-4 w-4" /></button>
          </span>
        </div>
      </div>
      <div v-if="list.owner_id === user.id" class="mt-3 flex flex-col gap-2 sm:flex-row">
        <input v-model="inviteEmail[list.id]" placeholder="Invita utente (email)" class="app-input" />
        <button @click="inviteUser(list)" class="app-button-primary px-3 py-1.5 text-xs">Invita</button>
      </div>
    </div>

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
const newListName = ref('');
const inviteEmail = ref({});
const renamingList = ref(null);
const deletingList = ref(null);
const removingMember = ref(null); // { list, member }: se member è l'utente corrente, sta uscendo
const isLeaving = computed(() => removingMember.value?.member.id === user.value.id);

function productCountLabel(count) {
  if (!count) return 'Nessun prodotto valutato';
  return count === 1 ? '1 prodotto valutato' : `${count} prodotti valutati`;
}

function createList() {
  if (!newListName.value.trim()) return;
  router.post('/lists', { name: newListName.value }, {
    onSuccess: () => {
      newListName.value = '';
      showNotification('Lista creata!');
    },
    onError: () => showNotification('Errore nella creazione', 'error')
  });
}

function renameList(list) {
  renamingList.value = list;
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

function deleteList(list) {
  deletingList.value = list;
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

function inviteUser(list) {
  const email = inviteEmail.value[list.id];
  if (!email) return;
  router.post(`/lists/${list.id}/invite`, { email }, {
    onSuccess: () => {
      inviteEmail.value[list.id] = '';
      showNotification('Invito inviato!');
    },
    onError: (errors) => showNotification(errors.email || 'Errore invio invito', 'error')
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
