<script setup lang="ts">
import { useToast } from '@/composables/useToast'

const { message, type, action, runAction } = useToast()
</script>

<template>
    <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 translate-y-2"
    >
        <div
            v-if="message"
            role="status"
            aria-live="polite"
            class="app-toast"
            :class="type === 'success' ? 'app-toast--success' : 'app-toast--error'"
        >
            <span>{{ message }}</span>
            <button v-if="action" type="button" data-test="toast-action" class="app-toast-action" @click="runAction">
                {{ action.label }}
            </button>
        </div>
    </Transition>
</template>
