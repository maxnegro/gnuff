import { mount } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ScannerPage from '@/Pages/Scanner.vue';
import { resetTestState } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

vi.mock('@teckel/vue-barcode-reader', () => ({
    StreamBarcodeReader: defineComponent({
        name: 'StreamBarcodeReaderStub',
        props: {
            torch: {
                type: Boolean,
                default: false,
            },
        },
        emits: ['result', 'error', 'update:hasTorch'],
        template: `
            <div>
                <button data-test="emit-torch" @click="$emit('update:hasTorch', true)">torch</button>
                <button data-test="emit-valid" @click="$emit('result', { format: 7, text: '801234567890' })">valid</button>
                <button data-test="emit-invalid" @click="$emit('result', { format: 1, text: 'ignore-me' })">invalid</button>
                <span data-test="torch-state">{{ torch ? 'on' : 'off' }}</span>
            </div>
        `,
    }),
}));

const ProductResultStub = defineComponent({
    name: 'ProductResult',
    props: { modelValue: Boolean, product: { type: Object, default: null } },
    emits: ['update:modelValue', 'edit-barcode'],
    template: '<div v-if="modelValue" data-test="result">{{ product.barcode }}</div>',
});

vi.mock('@/Components/SythosBarcodeReader.vue', () => ({
    __esModule: true,
    default: defineComponent({
        name: 'SythosBarcodeReader',
        emits: ['result', 'error'],
        template: '<div data-test="sythos-reader" />',
    }),
}));

const getUserMedia = vi.fn();
const vibrate = vi.fn();
const BARCODE = '801234567890';

async function mountScanner() {
    const wrapper = mount(ScannerPage, { global: { stubs: { ProductResult: ProductResultStub } } });
    await flushPromises();

    return wrapper;
}

const hasReader = (wrapper) => wrapper.find('[data-test="torch-state"]').exists();

describe('Scanner page', () => {
    beforeEach(() => {
        resetTestState();
        localStorage.clear();
        vibrate.mockReset();
        getUserMedia.mockReset();
        getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] });
        Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
        Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
        window.isSecureContext = true;
    });

    afterEach(() => vi.useRealTimers());

    it('mostra un messaggio e permette l inserimento manuale se la fotocamera è negata', async () => {
        getUserMedia.mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
        const wrapper = await mountScanner();

        expect(wrapper.get('[data-test="camera-error"]').text()).toContain('Consenti l\'accesso');
        expect(hasReader(wrapper)).toBe(false);

        await wrapper.get('[data-test="manual-entry"]').trigger('click');
        await wrapper.get('[data-test="barcode-input"]').setValue('4006381333931');
        expect(wrapper.get('[data-test="result"]').text()).toBe('4006381333931');
    });

    it('spiega che serve HTTPS quando il browser nega la fotocamera al sito', async () => {
        window.isSecureContext = false;
        Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });

        const wrapper = await mountScanner();

        expect(wrapper.get('[data-test="camera-error"]').text()).toContain('HTTPS');
    });

    it('passa al lettore Sythos e ricorda la scelta', async () => {
        const wrapper = await mountScanner();
        expect(hasReader(wrapper)).toBe(true);

        await wrapper.get('[data-test="options"]').trigger('click');
        await wrapper.get('[data-test="engine"]').setValue('sythos');
        await wrapper.getComponent({ name: 'Modal' }).vm.$emit('close');
        await vi.waitFor(() => expect(wrapper.find('[data-test="sythos-reader"]').exists()).toBe(true));
        expect(hasReader(wrapper)).toBe(false);

        const reopened = await mountScanner();
        await vi.waitFor(() => expect(reopened.find('[data-test="sythos-reader"]').exists()).toBe(true));
    });

    it('offre la torcia solo se la fotocamera ce l ha', async () => {
        const wrapper = await mountScanner();
        expect(wrapper.find('[data-test="torch"]').exists()).toBe(false);

        await wrapper.get('[data-test="emit-torch"]').trigger('click');
        await wrapper.get('[data-test="torch"]').trigger('click');

        expect(wrapper.get('[data-test="torch-state"]').text()).toBe('on');
    });

    it('apre il risultato e ferma la fotocamera quando legge un codice supportato', async () => {
        const wrapper = await mountScanner();

        await wrapper.get('[data-test="emit-invalid"]').trigger('click');
        expect(wrapper.find('[data-test="result"]').exists()).toBe(false);

        await wrapper.get('[data-test="emit-valid"]').trigger('click');
        expect(wrapper.get('[data-test="result"]').text()).toBe(BARCODE);
        expect(vibrate).toHaveBeenCalledTimes(1);
        expect(hasReader(wrapper)).toBe(false);
    });

    it('chiuso il risultato riprende subito, ma aspetta prima di riaprire lo stesso codice', async () => {
        const wrapper = await mountScanner();
        vi.useFakeTimers({ toFake: ['Date'] });
        await wrapper.get('[data-test="emit-valid"]').trigger('click');

        await wrapper.getComponent(ProductResultStub).vm.$emit('update:modelValue', false);
        await wrapper.vm.$nextTick();
        await wrapper.get('[data-test="emit-valid"]').trigger('click');
        expect(wrapper.find('[data-test="result"]').exists()).toBe(false);

        vi.advanceTimersByTime(3000);
        await wrapper.get('[data-test="emit-valid"]').trigger('click');
        expect(wrapper.find('[data-test="result"]').exists()).toBe(true);
    });

    it('ripropone il codice da correggere', async () => {
        const wrapper = await mountScanner();
        await wrapper.get('[data-test="emit-valid"]').trigger('click');

        const result = wrapper.getComponent(ProductResultStub);
        result.vm.$emit('edit-barcode', BARCODE);
        result.vm.$emit('update:modelValue', false);
        await flushPromises();

        expect(wrapper.get('[data-test="barcode-input"]').element.value).toBe(BARCODE);
        expect(hasReader(wrapper)).toBe(false);
    });
});
