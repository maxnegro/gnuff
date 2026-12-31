<script setup>
import { ref, watch, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import axios from 'axios'
import ImageCropModal from './ImageCropModal.vue'
import ProductPreviewCard from './ProductPreviewCard.vue'
import RatingSelectForm from './RatingSelectForm.vue'
import { validateImageFile } from '@/utils/imageFileValidation'
import { isValidEan13 } from '@/utils/ean'
import { useToast } from '@/composables/useToast'

const { show: showNotification } = useToast()

const props = defineProps({
  modelValue: Boolean,
  initialStep: { type: String, default: 'ean' },
  initialForm: { type: Object, default: () => ({ barcode: '', name: '', image_url: '', rating: '' }) },
  ratingId: { type: Number, default: null },
  readOnlyIfRated: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue', 'saved'])

const show = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})


const manualStep = ref(props.initialStep)
const manualForm = ref({ ...props.initialForm })
const currentRatingId = ref(props.ratingId)
// Il voto salvato: manualForm.rating cambia appena l'utente ne sceglie un altro
const savedRating = ref(props.initialForm?.rating || '')
const manualFormError = ref('')
const manualFormLoading = ref(false)
const productNotFound = ref(false)
const showImageInput = ref(false)
const newImageUrl = ref('')
const showImageCropModal = ref(false)
const imageCropModalRef = ref(null)
const fileInputRef = ref(null)
const cameraInputRef = ref(null)
const imageUploadLoading = ref(false)

// Ref per l'input EAN
const eanInputRef = ref(null)

const ratingOptions = [
  { value: 'gnuf', emoji: '😋', label: 'Gnuf' },
  { value: 'ok', emoji: '😊', label: 'Ok' },
  { value: 'meh', emoji: '😐', label: 'Meh' },
  { value: 'bleah', emoji: '🤮', label: 'Bleah' },
]

const currentRatingOption = computed(() =>
  ratingOptions.find(opt => opt.value === manualForm.value.rating) || null
)

const placeholder = '/img/gnuff-placeholder-192.png';

let activeBarcodeLookup = null

function setManualLookupError(error) {
  const code = error?.response?.data?.details?.error_code || error?.response?.data?.code
  const retryAfter = error?.response?.data?.details?.retry_after

  if (code === 'OFF_RATE_LIMITED' || code === 'OFF_CIRCUIT_OPEN' || code === 'OFF_UNAVAILABLE') {
    manualFormError.value = retryAfter
      ? `OpenFoodFacts è temporaneamente sovraccarico. Riprova tra circa ${retryAfter} secondi.`
      : 'OpenFoodFacts è temporaneamente sovraccarico. Riprova più tardi.'
    return
  }

  if (error?.response?.status === 429) {
    manualFormError.value = 'Troppe richieste prodotto. Riprova più tardi.'
    return
  }

  manualFormError.value = ''
}


// Gestione chiusura con ESC
function handleEscClose(e) {
  if (e.key === 'Escape') {
    show.value = false
  }
}

onMounted(() => {
  watch(
    () => props.modelValue,
    (v) => {
      if (v) {
        window.addEventListener('keydown', handleEscClose)
      } else {
        window.removeEventListener('keydown', handleEscClose)
      }
    },
    { immediate: true }
  )
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscClose)
})


// Quando la modale viene aperta, resetta lo stato e prova a recuperare immagine se mancante
watch(() => props.modelValue, async (v) => {
  if (v) {
    currentRatingId.value = props.ratingId
    manualStep.value =
      props.initialStep === 'dati' && props.readOnlyIfRated && props.initialForm?.rating
        ? 'readonly'
        : props.initialStep
    // Usa sempre i dati dal DB come base
    manualForm.value = { ...props.initialForm }
    savedRating.value = props.initialForm?.rating || ''
    activeBarcodeLookup = null
    manualFormLoading.value = false
    productNotFound.value = false
    manualFormError.value = ''
    showImageInput.value = false
    newImageUrl.value = ''
    await nextTick()
    if (manualStep.value === 'ean' && eanInputRef.value) {
      eanInputRef.value.focus()
    }
    // La fetch viene fatta solo se i campi sono vuoti nel DB (props.initialForm)
    if (
      manualStep.value === 'dati' &&
      manualForm.value.barcode &&
      (!props.initialForm.image_url || !props.initialForm.name)
    ) {
      const barcode = manualForm.value.barcode
      try {
        const res = await axios.get(`/product/${barcode}`)
        // Nel frattempo la modale può mostrare un altro prodotto
        if (manualForm.value.barcode === barcode && res.data && res.data.product) {
          // Aggiorna solo i campi ancora vuoti
          if (!manualForm.value.image_url && res.data.product.image_url) {
            manualForm.value.image_url = res.data.product.image_url
          }
          if (!manualForm.value.name && res.data.product.name) {
            manualForm.value.name = res.data.product.name
          }
        }
      } catch (e) {
        // Silenzio errori, fallback su placeholder
      }
    }
  }
})

function handleBarcodeInput() {
  manualFormError.value = ''
  productNotFound.value = false

  // Gli altri codici potrebbero essere incompleti: li cerca l'utente con il pulsante
  if (isValidEan13(manualForm.value.barcode.trim())) {
    cercaEAN()
  }
}

async function cercaEAN() {
  const barcode = manualForm.value.barcode.trim()
  if (!barcode) {
    manualFormError.value = 'Inserisci un codice a barre.'
    return
  }

  if (activeBarcodeLookup === barcode) {
    return
  }

  manualForm.value.barcode = barcode
  manualFormError.value = ''
  productNotFound.value = false
  manualFormLoading.value = true
  activeBarcodeLookup = barcode

  try {
    const res = await axios.get(`/product/${encodeURIComponent(barcode)}`)
    // Nel frattempo la modale può essere stata chiusa e riaperta
    if (activeBarcodeLookup !== barcode) {
      return
    }

    if (res.data?.not_found) {
      productNotFound.value = true
    } else if (res.data?.product) {
      manualForm.value.name = res.data.product.name || ''
      manualForm.value.image_url = res.data.product.image_url || ''
      manualForm.value.rating = res.data.rating || ''
      savedRating.value = res.data.rating || ''
      currentRatingId.value = res.data.rating_id ?? null
      manualStep.value = res.data.rating ? 'readonly' : 'dati'
    } else {
      manualStep.value = 'errore'
    }
  } catch (e) {
    if (activeBarcodeLookup !== barcode) {
      return
    }
    setManualLookupError(e)
    manualStep.value = 'errore'
  } finally {
    if (activeBarcodeLookup === barcode) {
      activeBarcodeLookup = null
      manualFormLoading.value = false
    }
  }
}

function addMissingProduct() {
  manualForm.value = { barcode: manualForm.value.barcode, name: '', image_url: '', rating: '' }
  currentRatingId.value = null
  manualStep.value = 'dati'
}

async function updateImageUrl() {
  manualFormError.value = ''
  manualFormLoading.value = true
  try {
    const response = await axios.put(`/product/${manualForm.value.barcode}`, {
      name: manualForm.value.name,
      image_url: newImageUrl.value === '' ? null : newImageUrl.value,
    })
    manualForm.value.image_url = response.data?.product?.image_url ?? null
    showImageInput.value = false
    newImageUrl.value = ''
  } catch (e) {
    if (e.response && e.response.data && (e.response.data.message || e.response.data.error)) {
      manualFormError.value = e.response.data.message || e.response.data.error
    } else {
      manualFormError.value = "Errore durante l'aggiornamento immagine."
    }
  } finally {
    manualFormLoading.value = false
  }
}

/**
 * Handle image file selection and open crop modal
 */
async function handleImageFileSelected(event) {
  const target = event.target
  const file = target.files?.[0]
  if (!file) return

  const validation = validateImageFile(file)
  if (!validation.isValid) {
    manualFormError.value = validation.error
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
    return
  }

  try {
    await imageCropModalRef.value?.loadImageFromFile(file)
    showImageCropModal.value = true
  } catch (e) {
    manualFormError.value = 'Errore nel caricamento dell\'immagine'
  }

  // Reset input
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

/**
 * Handle camera capture and open crop modal
 */
async function handleCameraCapture(event) {
  const target = event.target
  const file = target.files?.[0]
  if (!file) return

  const validation = validateImageFile(file)
  if (!validation.isValid) {
    manualFormError.value = validation.error
    if (cameraInputRef.value) {
      cameraInputRef.value.value = ''
    }
    return
  }

  try {
    await imageCropModalRef.value?.loadImageFromFile(file)
    showImageCropModal.value = true
  } catch (e) {
    manualFormError.value = 'Errore nel caricamento della foto'
  }

  // Reset input
  if (cameraInputRef.value) {
    cameraInputRef.value.value = ''
  }
}

/**
 * Handle cropped image confirmation
 */
async function handleImageCropConfirm(base64) {
  imageUploadLoading.value = true
  manualFormError.value = ''

  try {
    const response = await axios.post(`/product/${manualForm.value.barcode}/image`, {
      image_base64: base64,
    })

    if (response.data.success) {
      manualForm.value.image_url = response.data.image_url
      showImageInput.value = false
      newImageUrl.value = ''
    } else {
      manualFormError.value = response.data.message || 'Errore durante l\'upload'
    }
  } catch (e) {
    if (e.response?.data?.message) {
      manualFormError.value = e.response.data.message
    } else if (e.response?.data?.error) {
      manualFormError.value = e.response.data.error
    } else {
      manualFormError.value = 'Errore durante l\'upload dell\'immagine'
    }
  } finally {
    imageUploadLoading.value = false
    showImageCropModal.value = false
  }
}

async function removeRating() {
  manualFormError.value = ''
  if (!currentRatingId.value) return
  manualFormError.value = ''
  manualFormLoading.value = true
  const removed = { barcode: manualForm.value.barcode, value: savedRating.value }
  try {
    await axios.delete(`/api/rate/${currentRatingId.value}`)
    emit('saved')
    show.value = false
    showNotification('Valutazione rimossa', 'success', {
      action: { label: 'Annulla', handler: () => restoreRating(removed) },
    })
  } catch (e) {
    if (e.response && e.response.data && (e.response.data.message || e.response.data.error)) {
      manualFormError.value = e.response.data.message || e.response.data.error
    } else {
      manualFormError.value = 'Errore durante la rimozione della valutazione.'
    }
  } finally {
    manualFormLoading.value = false
  }
}

async function restoreRating(removed) {
  try {
    await axios.post('/rate', removed)
    emit('saved')
    showNotification('Valutazione ripristinata')
  } catch (e) {
    showNotification('Non è stato possibile ripristinare la valutazione', 'error')
  }
}

async function submitManualForm() {
  manualFormError.value = ''
  manualFormLoading.value = true
  try {
    // Confronta con i dati originali dal DB
    const original = props.initialForm || {}
    const updates = {}
    updates.name = manualForm.value.name
    updates.image_url = manualForm.value.image_url === '' ? null : manualForm.value.image_url
    let productExists = !!manualForm.value.barcode
    if (productExists) {
      await axios.put(`/product/${manualForm.value.barcode}`, updates)
    } else {
      await axios.post('/product', {
        barcode: manualForm.value.barcode,
        name: manualForm.value.name,
        image_url: manualForm.value.image_url === '' ? null : manualForm.value.image_url,
      })
    }
    await axios.post('/rate', {
      barcode: manualForm.value.barcode,
      value: manualForm.value.rating,
    })
    emit('saved')
    show.value = false
    showNotification('Valutazione salvata!')
  } catch (e) {
    // Mostra messaggio dettagliato se disponibile
    if (e.response && e.response.data && (e.response.data.message || e.response.data.error)) {
      manualFormError.value = e.response.data.message || e.response.data.error
    } else if (e.response && e.response.data && typeof e.response.data === 'string') {
      manualFormError.value = e.response.data
    } else {
      manualFormError.value = 'Errore durante il salvataggio. Controlla i dati.'
    }
  } finally {
    manualFormLoading.value = false
  }
}
</script>
<template>
  <Transition
    enter-active-class="ease-out duration-300"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="ease-in duration-200"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div v-if="show" class="app-modal-overlay">
      <div class="app-modal-backdrop" @click="show = false" />
      <Transition
        appear
        enter-active-class="ease-out duration-300"
        enter-from-class="opacity-0 translate-y-full sm:translate-y-4 sm:scale-95"
        enter-to-class="opacity-100 translate-y-0 sm:scale-100"
        leave-active-class="ease-in duration-200"
        leave-from-class="opacity-100 translate-y-0 sm:scale-100"
        leave-to-class="opacity-0 translate-y-full sm:translate-y-4 sm:scale-95"
      >
        <div role="dialog" aria-modal="true" aria-label="Valutazione prodotto" class="app-modal-content sm:max-w-lg p-6 sm:p-7">
      <button type="button" aria-label="Chiudi" @click="show = false" class="app-icon-btn absolute right-4 top-4">✖</button>
      <div class="mb-5 pr-10">
        <p class="text-xs font-semibold uppercase tracking-[0.24em] text-primary-600">Valutazione prodotto</p>
      </div>
      <form v-if="manualStep === 'ean'" @submit.prevent="cercaEAN" class="flex flex-col gap-3">
        <input
          v-model="manualForm.barcode"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          enterkeyhint="search"
          aria-label="Codice a barre"
          placeholder="EAN (barcode)"
          class="app-input"
          required
          autofocus
          ref="eanInputRef"
          :readonly="manualFormLoading"
          @input="handleBarcodeInput"
        />
        <button type="submit" :disabled="manualFormLoading || !manualForm.barcode" class="app-button-primary mt-2 w-full disabled:cursor-not-allowed disabled:opacity-60">
          {{ manualFormLoading ? 'Cerco…' : 'Cerca prodotto' }}
        </button>
        <div v-if="productNotFound" role="status" data-test="product-not-found" class="flex flex-col gap-3">
          <p class="text-sm text-soft">Nessun prodotto con questo codice. Controlla di averlo scritto bene, oppure aggiungilo tu.</p>
          <button type="button" class="app-button-secondary w-full" @click="addMissingProduct">Aggiungi prodotto</button>
        </div>
        <p v-if="manualFormError" class="app-error-text">{{ manualFormError }}</p>
      </form>
      <div v-else-if="manualStep === 'readonly'" class="flex flex-col gap-4" data-test="readonly-product-view">
        <ProductPreviewCard
          :name="manualForm.name"
          :barcode="manualForm.barcode"
          :image-url="manualForm.image_url"
          :placeholder="placeholder"
          :editable="false"
        />
        <div class="app-surface-soft flex items-center justify-between rounded-3xl p-4">
          <span class="text-xs font-semibold uppercase tracking-[0.18em] text-soft">Valutazione attuale</span>
          <span class="flex items-center gap-2 text-lg font-semibold">
            <span class="text-2xl leading-none" aria-hidden="true">{{ currentRatingOption?.emoji }}</span>
            <span>{{ currentRatingOption?.label || manualForm.rating }}</span>
          </span>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            data-test="edit-rating-btn"
            class="app-button-primary flex-1"
            @click="manualStep = 'dati'"
          >
            Modifica valutazione
          </button>
          <button
            type="button"
            data-test="close-readonly-btn"
            class="app-button-secondary flex-1"
            @click="show = false"
          >
            Chiudi
          </button>
        </div>
      </div>
      <div v-else-if="manualStep === 'dati'" class="flex flex-col gap-4">
        <ProductPreviewCard
          :name="manualForm.name"
          :barcode="manualForm.barcode"
          :image-url="manualForm.image_url"
          :placeholder="placeholder"
          @change-image="showImageInput = true; newImageUrl = manualForm.image_url || ''"
        />
        <div v-if="showImageInput" class="flex flex-col gap-2 mb-2">
          <input v-model="newImageUrl" type="url" placeholder="Nuovo URL immagine" class="app-input" />
          <div class="flex gap-2 flex-wrap">
            <button
              @click="updateImageUrl"
              type="button"
              :disabled="imageUploadLoading"
              class="flex-1 app-button-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Salva URL
            </button>
            <button
              @click="fileInputRef?.click()"
              type="button"
              :disabled="imageUploadLoading"
              class="flex-1 app-button-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              📁 File
            </button>
            <button
              @click="cameraInputRef?.click()"
              type="button"
              :disabled="imageUploadLoading"
              class="flex-1 app-button-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              📷 Foto
            </button>
            <button @click="showImageInput = false" type="button" class="flex-1 app-button-secondary">
              Annulla
            </button>
          </div>
          <!-- Hidden file inputs -->
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            class="hidden"
            @change="handleImageFileSelected"
          />
          <input
            ref="cameraInputRef"
            type="file"
            accept="image/*"
            capture="environment"
            class="hidden"
            @change="handleCameraCapture"
          />
        </div>
        <p v-if="!manualForm.name && !manualFormLoading" class="text-sm text-soft">Nome non disponibile su OpenFoodFacts: inseriscilo per salvare.</p>
        <RatingSelectForm
          v-model:name="manualForm.name"
          v-model:rating="manualForm.rating"
          :rating-id="currentRatingId"
          :loading="manualFormLoading"
          :error="manualFormError"
          :rating-options="ratingOptions"
          @submit="submitManualForm"
          @delete="removeRating"
        />
      </div>
      <div v-else-if="manualStep === 'errore'" class="flex flex-col gap-3">
        <p class="app-error-text">Non è stato possibile recuperare il prodotto. Inserisci i dati manualmente.</p>
        <RatingSelectForm
          v-model:name="manualForm.name"
          v-model:rating="manualForm.rating"
          :rating-id="currentRatingId"
          :loading="manualFormLoading"
          :error="manualFormError"
          :rating-options="ratingOptions"
          @submit="submitManualForm"
          @delete="removeRating"
        />
      </div>

        </div>
      </Transition>
    </div>
  </Transition>
  <!-- Image Crop Modal -->
  <ImageCropModal
    ref="imageCropModalRef"
    :is-open="showImageCropModal"
    @close="showImageCropModal = false"
    @confirm="handleImageCropConfirm"
  />
</template>
