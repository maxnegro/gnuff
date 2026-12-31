import { ref } from 'vue'

export type ToastType = 'success' | 'error'

export interface ToastAction {
    label: string
    handler: () => void
}

interface ToastOptions {
    action?: ToastAction
    duration?: number
}

const DEFAULT_DURATION_MS = 2500
// Con un'azione serve il tempo di leggere e toccare il pulsante
const ACTION_DURATION_MS = 6000

const message = ref<string | null>(null)
const type = ref<ToastType>('success')
const action = ref<ToastAction | null>(null)
let timer: ReturnType<typeof setTimeout> | null = null

export function useToast() {
    function show(msg: string, toastType: ToastType = 'success', options: ToastOptions = {}) {
        if (timer) clearTimeout(timer)
        message.value = msg
        type.value = toastType
        action.value = options.action ?? null
        timer = setTimeout(clear, options.duration ?? (options.action ? ACTION_DURATION_MS : DEFAULT_DURATION_MS))
    }

    function clear() {
        if (timer) clearTimeout(timer)
        message.value = null
        action.value = null
    }

    function runAction() {
        const handler = action.value?.handler
        clear()
        handler?.()
    }

    return { message, type, action, show, clear, runAction }
}
