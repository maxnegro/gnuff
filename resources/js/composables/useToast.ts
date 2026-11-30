import { ref } from 'vue'

export type ToastType = 'success' | 'error'

const message = ref<string | null>(null)
const type = ref<ToastType>('success')
let timer: ReturnType<typeof setTimeout> | null = null

export function useToast() {
    function show(msg: string, toastType: ToastType = 'success', duration = 2500) {
        if (timer) clearTimeout(timer)
        message.value = msg
        type.value = toastType
        timer = setTimeout(() => {
            message.value = null
        }, duration)
    }

    function clear() {
        if (timer) clearTimeout(timer)
        message.value = null
    }

    return { message, type, show, clear }
}
