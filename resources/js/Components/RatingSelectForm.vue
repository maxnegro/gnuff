<template>
  <form @submit.prevent="$emit('submit')" class="flex flex-col gap-3">
    <input
      :value="name"
      @input="$emit('update:name', ($event.target as HTMLInputElement).value)"
      type="text"
      placeholder="Nome prodotto"
      class="app-input"
      required
    />
    <div
      role="radiogroup"
      aria-label="Valutazione prodotto"
      class="grid grid-cols-2 gap-3"
    >
      <button
        v-for="opt in ratingOptions"
        :key="opt.value"
        type="button"
        role="radio"
        :aria-checked="rating === opt.value"
        :data-value="opt.value"
        class="app-rating-btn"
        :class="{ 'app-rating-btn--active': rating === opt.value }"
        @click="$emit('update:rating', opt.value)"
        @keydown.space.prevent="$emit('update:rating', opt.value)"
        @keydown.enter.prevent="$emit('update:rating', opt.value)"
      >
        <span class="text-3xl leading-none" aria-hidden="true">{{ getEmoji(opt) }}</span>
        <span class="text-sm font-semibold">{{ getLabel(opt) }}</span>
      </button>
    </div>
    <button
      type="submit"
      :disabled="loading || !rating"
      class="app-button-primary mt-2 w-full disabled:cursor-not-allowed disabled:opacity-60"
    >
      Salva valutazione
    </button>
    <button
      v-if="ratingId"
      type="button"
      @click="$emit('delete')"
      :disabled="loading"
      data-test="remove-rating"
      class="app-button-secondary w-full disabled:cursor-not-allowed disabled:opacity-60"
    >
      Rimuovi valutazione
    </button>
    <p v-if="error" class="text-red-500 dark:text-red-400">{{ error }}</p>
  </form>
</template>

<script setup lang="ts">
export interface RatingOption {
  value: string
  label: string
  emoji?: string
}

defineProps<{
  name: string
  rating: string
  ratingId?: number | null
  loading: boolean
  error?: string | null
  ratingOptions: RatingOption[]
}>()

defineEmits<{
  (e: 'update:name', value: string): void
  (e: 'update:rating', value: string): void
  (e: 'submit'): void
  (e: 'delete'): void
}>()

function getEmoji(opt: RatingOption): string {
  if (opt.emoji) return opt.emoji
  const parts = opt.label.trim().split(/\s+/)
  return parts.length > 1 ? parts[0] : '⭐'
}

function getLabel(opt: RatingOption): string {
  if (opt.emoji) return opt.label
  const parts = opt.label.trim().split(/\s+/)
  return parts.length > 1 ? parts.slice(1).join(' ') : opt.label
}
</script>
