import { mount } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ScannerPage from '@/Pages/Scanner.vue';
import { resetTestState } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

vi.mock('@/Components/SythosBarcodeReader.vue', () => ({
    __esModule: true,
    default: defineComponent({
        name: 'SythosBarcodeReader',
        props: { torch: Boolean },
        emits: ['result', 'error', 'update:hasTorch'],
        template: `
            <div>
                <button data-test="emit-torch" @click="$emit('update:hasTorch', true)">torch</button>
                <button data-test="emit-valid" @click="$emit('result', '801234567890')">valid</button>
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

const vibrate = vi.fn();
const BARCODE = '801234567890';

const mountScanner = () => mount(ScannerPage, { global: { stubs: { ProductResult: ProductResultStub } } });
const failCamera = (wrapper, error) => wrapper.getComponent({ name: 'SythosBarcodeReader' }).vm.$emit('error', error);

const hasReader = (wrapper) => wrapper.find('[data-test="torch-state"]').exists();

describe('Scanner page', () => {
    beforeEach(() => {
        resetTestState();
        vibrate.mockReset();
        Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
        window.isSecureContext = true;
    });

    afterEach(() => vi.useRealTimers());

    it('mostra un messaggio e permette l inserimento manuale se la fotocamera è negata', async () => {
        const wrapper = mountScanner();
        await failCamera(wrapper, Object.assign(new Error('denied'), { name: 'NotAllowedError' }));

        expect(wrapper.get('[data-test="camera-error"]').text()).toContain('Consenti l\'accesso');
        expect(hasReader(wrapper)).toBe(false);

        await wrapper.get('[data-test="manual-entry"]').trigger('click');
        await wrapper.get('[data-test="barcode-input"]').setValue('4006381333931');
        expect(wrapper.get('[data-test="result"]').text()).toBe('4006381333931');
    });

    it('spiega che serve HTTPS quando il browser nega la fotocamera al sito', async () => {
        window.isSecureContext = false;
        const wrapper = mountScanner();
        await failCamera(wrapper, new TypeError('mediaDevices'));

        expect(wrapper.get('[data-test="camera-error"]').text()).toContain('HTTPS');
    });

    it('con Riprova riaccende il lettore', async () => {
        const wrapper = mountScanner();
        await failCamera(wrapper, new Error('busy'));
        expect(hasReader(wrapper)).toBe(false);

        await wrapper.get('[data-test="camera-error"] button').trigger('click');

        expect(wrapper.find('[data-test="camera-error"]').exists()).toBe(false);
        expect(hasReader(wrapper)).toBe(true);
    });

    it('offre la torcia solo se la fotocamera ce l ha', async () => {
        const wrapper = mountScanner();
        expect(wrapper.find('[data-test="torch"]').exists()).toBe(false);

        await wrapper.get('[data-test="emit-torch"]').trigger('click');
        await wrapper.get('[data-test="torch"]').trigger('click');

        expect(wrapper.get('[data-test="torch-state"]').text()).toBe('on');
    });

    it('apre il risultato e ferma la fotocamera quando legge un codice', async () => {
        const wrapper = mountScanner();

        await wrapper.get('[data-test="emit-valid"]').trigger('click');
        expect(wrapper.get('[data-test="result"]').text()).toBe(BARCODE);
        expect(vibrate).toHaveBeenCalledTimes(1);
        expect(hasReader(wrapper)).toBe(false);
    });

    it('chiuso il risultato riprende subito, ma aspetta prima di riaprire lo stesso codice', async () => {
        const wrapper = mountScanner();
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
        const wrapper = mountScanner();
        await wrapper.get('[data-test="emit-valid"]').trigger('click');

        const result = wrapper.getComponent(ProductResultStub);
        result.vm.$emit('edit-barcode', BARCODE);
        result.vm.$emit('update:modelValue', false);
        await flushPromises();

        expect(wrapper.get('[data-test="barcode-input"]').element.value).toBe(BARCODE);
        expect(hasReader(wrapper)).toBe(false);
    });
});
