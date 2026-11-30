<template>
  <div
    class="flex items-start gap-4 rounded-3xl bg-app-muted p-4"
  >
    <div class="flex flex-shrink-0 flex-col items-center">
      <img
        :src="imageUrl || placeholder"
        :alt="name ? `Immagine di ${name}` : 'Placeholder prodotto'"
        loading="lazy"
        @error="handleImageError"
        class="h-20 w-20 rounded-2xl object-cover border-2 border-transparent"
        :class="editable ? 'cursor-pointer hover:border-primary-400 focus:border-primary-400 focus:outline-none' : ''"
        :role="editable ? 'button' : undefined"
        :tabindex="editable ? 0 : undefined"
        @click="editable && $emit('change-image')"
        @keydown.enter="editable && $emit('change-image')"
        @keydown.space="editable && $emit('change-image')"
      />
      <button
        v-if="editable"
        type="button"
        @click="$emit('change-image')"
        class="app-button-secondary mt-2 px-3 py-1.5 text-xs"
        aria-label="Cambia immagine prodotto"
      >
        Cambia
      </button>
    </div>
    <div class="flex flex-col gap-1 overflow-hidden">
      <div class="text-base font-bold leading-snug">{{ name || 'Nome non disponibile' }}</div>
      <div class="text-xs font-medium text-soft">
        EAN: {{ barcode }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    name: string
    barcode: string
    imageUrl?: string | null
    placeholder?: string
    editable?: boolean
  }>(),
  {
    editable: true,
  },
)

const emit = defineEmits<{
  (e: 'change-image'): void
}>()

function handleImageError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext fill="%23666" font-family="sans-serif" font-size="14" x="50" y="55" text-anchor="middle"%3ENo image%3C/text%3E%3C/svg%3E';
}
</script>
