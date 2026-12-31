<template>
  <div v-if="isOpen" class="app-modal-overlay">
    <div class="app-modal-backdrop" @click="onCancel"></div>

    <div class="app-modal-content flex flex-col gap-4 p-5 sm:max-w-md sm:p-6">
      <div class="flex items-center justify-between">
        <h2 class="font-display text-2xl font-extrabold">Ritaglia la foto</h2>
        <button type="button" class="app-icon-btn -me-2" aria-label="Chiudi il ritaglio" @click="onCancel"><AppIcon name="close" /></button>
      </div>

      <div v-if="isLoading" class="flex flex-col items-center justify-center gap-4 py-16">
        <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary-700 border-t-transparent"></div>
        <p class="text-sm text-soft">Caricamento immagine...</p>
      </div>

      <p v-if="error" class="app-error-text" role="alert">{{ error }}</p>

      <div v-show="image && !isLoading" class="flex flex-col gap-4">
        <!-- Quadrato come il canvas, altrimenti la foto appare deformata -->
        <div class="mx-auto aspect-square w-full max-w-[min(100%,50dvh)] cursor-move select-none overflow-hidden rounded-3xl bg-app-muted">
          <canvas
            :ref="setCanvasElement"
            @mousedown="onMousedown"
            @dblclick="handleDblClick"
            @wheel="handleWheel"
            class="block h-full w-full"
            role="slider"
            :aria-label="`Canvas per ritaglio immagine. Zoom: ${zoomPercentage}%. Usare la rotella del mouse per zoomare, trascinare per spostare.`"
            tabindex="0"
            @keydown.arrow-up="handleArrowUp"
            @keydown.arrow-down="handleArrowDown"
            @keydown.arrow-left="handleArrowLeft"
            @keydown.arrow-right="handleArrowRight"
          ></canvas>
        </div>
        <p class="text-center text-sm text-soft">Trascina per spostare, pizzica per ingrandire</p>

        <div class="flex items-center gap-3">
          <input
            type="range"
            :value="zoom"
            :min="minZoom"
            :max="maxZoom"
            step="0.05"
            @input="handleZoomChange"
            class="h-11 min-w-0 flex-1 cursor-pointer accent-primary-700"
            role="slider"
            aria-label="Regola lo zoom dell'immagine"
          />
          <span class="min-w-[3rem] text-right text-sm tabular-nums text-soft">{{ zoomPercentage }}%</span>
          <button type="button" class="app-button-secondary" aria-label="Resetta zoom e posizione" @click="imageCropper.reset">Reset</button>
        </div>
      </div>

      <div class="flex gap-3">
        <button type="button" class="app-button-secondary flex-1" @click="onCancel">Annulla</button>
        <button
          type="button"
          class="app-button-primary flex-1 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="!image || isLoading"
          @click="onConfirm"
        >
          Conferma
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppIcon from '@/Components/AppIcon.vue'
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useImageCropper } from '@/composables/useImageCropper'

interface Props {
  isOpen: boolean
  initialImage?: string | File
}

interface Emits {
  (e: 'close'): void
  (e: 'confirm', base64: string): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const canvasElement = ref<HTMLCanvasElement | null>(null)
const imageCropper = useImageCropper(400, 400)
const { image, zoom, isLoading, error, maxZoom, minZoom } = imageCropper

const zoomPercentage = computed(() => Math.round(imageCropper.zoom.value * 100))

// Gesture state
const isDragging = ref(false)
const isZooming = ref(false)
const startX = ref(0)
const startY = ref(0)
const startPanX = ref(0)
const startPanY = ref(0)

const initialDistance = ref(0)
const startZoom = ref(1)
const lastTap = ref(0)

// Touch visual feedback
const isTouchActive = ref(false)

watch(
  () => imageCropper.image.value,
  () => {
    if (imageCropper.image.value && props.isOpen && canvasElement.value && !imageCropper.isLoading.value) {
      imageCropper.draw()
    }
  }
)

function setCanvasElement(element: HTMLCanvasElement | null) {
  // Clean up old listeners
  if (canvasElement.value) {
    canvasElement.value.removeEventListener('touchstart', onTouchStart)
    canvasElement.value.removeEventListener('touchmove', onTouchMove)
    canvasElement.value.removeEventListener('touchend', onTouchEnd)
  }

  canvasElement.value = element

  if (!element) {
    return
  }

  // Bind programmatic touch listeners with passive properties to allow preventDefault
  element.addEventListener('touchstart', onTouchStart, { passive: true })
  element.addEventListener('touchmove', onTouchMove, { passive: false })
  element.addEventListener('touchend', onTouchEnd, { passive: true })

  if (imageCropper.initCanvas(element) && imageCropper.image.value && !imageCropper.isLoading.value) {
    imageCropper.draw()
  }
}

// Mouse dragging handlers
const onMousedown = (e: MouseEvent) => {
  if (imageCropper.isLoading.value || !imageCropper.image.value) return
  isDragging.value = true
  startX.value = e.clientX
  startY.value = e.clientY
  startPanX.value = imageCropper.panX.value
  startPanY.value = imageCropper.panY.value

  window.addEventListener('mousemove', onMousemove)
  window.addEventListener('mouseup', onMouseup)
}

const onMousemove = (e: MouseEvent) => {
  if (!isDragging.value) return
  const dx = e.clientX - startX.value
  const dy = e.clientY - startY.value
  imageCropper.setPan(startPanX.value + dx, startPanY.value + dy)
}

const onMouseup = () => {
  isDragging.value = false
  window.removeEventListener('mousemove', onMousemove)
  window.removeEventListener('mouseup', onMouseup)
}

// Touch gesture handlers
const onTouchStart = (e: TouchEvent) => {
  if (imageCropper.isLoading.value || !imageCropper.image.value) return

  if (e.touches.length === 1) {
    isDragging.value = true
    isZooming.value = false
    startX.value = e.touches[0].clientX
    startY.value = e.touches[0].clientY
    startPanX.value = imageCropper.panX.value
    startPanY.value = imageCropper.panY.value

    // Double tap detection
    const now = Date.now()
    if (now - lastTap.value < 300) {
      imageCropper.reset()
    }
    lastTap.value = now
  } else if (e.touches.length === 2) {
    isDragging.value = false
    isZooming.value = true
    const t1 = e.touches[0]
    const t2 = e.touches[1]
    initialDistance.value = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY)
    startZoom.value = imageCropper.zoom.value
  }
}

const onTouchMove = (e: TouchEvent) => {
  if (imageCropper.isLoading.value || !imageCropper.image.value) return

  if (isDragging.value && e.touches.length === 1) {
    e.preventDefault()
    const dx = e.touches[0].clientX - startX.value
    const dy = e.touches[0].clientY - startY.value
    imageCropper.setPan(startPanX.value + dx, startPanY.value + dy)
  } else if (isZooming.value && e.touches.length === 2) {
    e.preventDefault()
    const t1 = e.touches[0]
    const t2 = e.touches[1]
    const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY)
    if (initialDistance.value > 0) {
      const ratio = dist / initialDistance.value
      imageCropper.setZoom(startZoom.value * ratio)
    }
  }
}

const onTouchEnd = () => {
  isDragging.value = false
  isZooming.value = false
  isTouchActive.value = false
}

const handleZoomChange = (event: Event) => {
  const target = event.target as HTMLInputElement
  imageCropper.setZoom(parseFloat(target.value))
}

const handleWheel = (e: WheelEvent) => {
  if (imageCropper.isLoading.value || !imageCropper.image.value) return
  e.preventDefault()
  const delta = e.deltaY > 0 ? -0.05 : 0.05
  const newZoom = imageCropper.zoom.value + delta
  imageCropper.setZoom(newZoom)
}

const handleArrowUp = () => {
  imageCropper.setPan(imageCropper.panX.value, imageCropper.panY.value + 10)
}

const handleArrowDown = () => {
  imageCropper.setPan(imageCropper.panX.value, imageCropper.panY.value - 10)
}

const handleArrowLeft = () => {
  imageCropper.setPan(imageCropper.panX.value + 10, imageCropper.panY.value)
}

const handleArrowRight = () => {
  imageCropper.setPan(imageCropper.panX.value - 10, imageCropper.panY.value)
}

const handleDblClick = () => {
  imageCropper.reset()
}

const onCancel = () => {
  imageCropper.reset()
  imageCropper.image.value = null
  imageCropper.error.value = null
  isDragging.value = false
  isZooming.value = false
  emit('close')
}

const onConfirm = async () => {
  const croppedBase64 = imageCropper.getCroppedImage('jpeg', 0.85)
  if (croppedBase64) {
    emit('confirm', croppedBase64)
    onCancel()
  }
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onMousemove)
  window.removeEventListener('mouseup', onMouseup)
  if (canvasElement.value) {
    canvasElement.value.removeEventListener('touchstart', onTouchStart)
    canvasElement.value.removeEventListener('touchmove', onTouchMove)
    canvasElement.value.removeEventListener('touchend', onTouchEnd)
  }
})

defineExpose({
  loadImageFromBase64: imageCropper.loadImageFromBase64,
  loadImageFromFile: imageCropper.loadImageFromFile,
})
</script>
