import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import ProductResult from '@/Components/ProductResult.vue';
import { axiosMock, resetTestState } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));
const loadImageFromFile = vi.fn();

vi.mock('@/Components/ImageCropModal.vue', () => ({
    __esModule: true,
    default: defineComponent({
        name: 'ImageCropModal',
        props: { isOpen: Boolean },
        emits: ['close', 'confirm'],
        setup(_, { expose }) {
            expose({ loadImageFromFile });
        },
        template: '<div v-if="isOpen" data-test="crop"><button data-test="crop-confirm" @click="$emit(\'confirm\', \'data:image/jpeg;base64,abc\')" /></div>',
    }),
}));

const product = {
    barcode: '8001234567890',
    name: 'Biscotti',
    image_url: '/storage/biscotti.jpg',
    rating: 'gnuf',
    rating_id: 42,
    author_name: 'Marco',
    rated_at: '2020-12-12T10:00:00Z',
};

let wrapper;
const find = (name) => wrapper.find(`[data-test="${name}"]`);
const click = (name) => wrapper.get(`[data-test="${name}"]`).trigger('click');
const pressEscape = async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
};

async function openEditForm() {
    await click('result-menu');
    await click('edit-product');
}

async function chooseFile(file) {
    const input = wrapper.get('[data-test="file-input"]');
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
    await input.trigger('change');
    await flushPromises();
}

describe('Menu di ProductResult', () => {
    beforeEach(() => {
        resetTestState();
        loadImageFromFile.mockReset();
        wrapper = mount(ProductResult, { props: { modelValue: true, product } });
    });
    afterEach(() => wrapper.unmount());

    it('rimuove la valutazione solo dopo la conferma e permette di annullare', async () => {
        axiosMock.delete.mockResolvedValue({});
        axiosMock.post.mockResolvedValue({ data: { rating: { id: 43, author_name: 'Test User' } } });

        await click('result-menu');
        await click('remove-rating');
        await flushPromises();
        expect(axiosMock.delete).not.toHaveBeenCalled();

        await click('confirm-accept');
        await flushPromises();
        expect(axiosMock.delete).toHaveBeenCalledExactlyOnceWith('/api/rate/42');
        expect(find('vote-saved').text()).toContain('Valutazione rimossa.');
        expect(wrapper.findAll('[data-value][aria-pressed="true"]')).toHaveLength(0);

        await click('undo');
        await flushPromises();
        expect(axiosMock.post).toHaveBeenCalledExactlyOnceWith('/rate', { barcode: '8001234567890', value: 'gnuf' });
        expect(wrapper.get('[data-value="gnuf"]').attributes('aria-pressed')).toBe('true');
    });

    it('mantiene il voto e spiega l errore se la rimozione fallisce', async () => {
        axiosMock.delete.mockRejectedValue(new Error('Network Error'));

        await click('result-menu');
        await click('remove-rating');
        await flushPromises();
        await click('confirm-accept');
        await flushPromises();

        expect(find('result-error').text()).toContain('Valutazione non rimossa');
        expect(wrapper.get('[data-value="gnuf"]').attributes('aria-pressed')).toBe('true');
    });

    it('non propone di rimuovere un voto che non c è', async () => {
        await wrapper.setProps({ product: { ...product, rating: null, rating_id: null } });

        await click('result-menu');

        expect(find('edit-product').exists()).toBe(true);
        expect(find('remove-rating').exists()).toBe(false);
    });

    it('salva il nome senza toccare l immagine e lo segnala alla chiusura', async () => {
        axiosMock.put.mockResolvedValue({ data: { product: { image_url: '/storage/biscotti.jpg' } } });
        await openEditForm();

        await wrapper.get('[data-test="edit-name"]').setValue(' Biscotti al miele ');
        await wrapper.get('[data-test="product-edit-form"]').trigger('submit');
        await flushPromises();

        expect(axiosMock.put).toHaveBeenCalledExactlyOnceWith('/product/8001234567890', { name: 'Biscotti al miele' });
        expect(find('product-name').text()).toBe('Biscotti al miele');

        await wrapper.setProps({ modelValue: false });
        expect(wrapper.emitted('saved')).toHaveLength(1);
    });

    it('resta sul modulo con ciò che si è scritto se il salvataggio fallisce', async () => {
        axiosMock.put.mockRejectedValue({ response: { data: { message: 'Impossibile scaricare l\'immagine' } } });
        await openEditForm();

        await wrapper.get('[data-test="edit-image-url"]').setValue('https://example.test/foto.jpg');
        await wrapper.get('[data-test="product-edit-form"]').trigger('submit');
        await flushPromises();

        expect(axiosMock.put).toHaveBeenCalledWith('/product/8001234567890', { name: 'Biscotti', image_url: 'https://example.test/foto.jpg' });
        expect(find('edit-error').text()).toBe('Impossibile scaricare l\'immagine');
        expect(wrapper.get('[data-test="edit-image-url"]').element.value).toBe('https://example.test/foto.jpg');
    });

    it('carica la foto ritagliata', async () => {
        axiosMock.post.mockResolvedValue({ data: { success: true, image_url: '/storage/nuova.jpg' } });
        await openEditForm();
        await chooseFile(new File(['x'], 'foto.jpg', { type: 'image/jpeg' }));

        await click('crop-confirm');
        await flushPromises();

        expect(axiosMock.post).toHaveBeenCalledExactlyOnceWith('/product/8001234567890/image', { image_base64: 'data:image/jpeg;base64,abc' });
        expect(wrapper.get('[data-test="product-edit-form"] img').attributes('src')).toBe('/storage/nuova.jpg');
    });

    it('rifiuta un file che non è un immagine supportata', async () => {
        await openEditForm();
        await chooseFile(new File(['x'], 'testo.txt', { type: 'text/plain' }));

        expect(loadImageFromFile).not.toHaveBeenCalled();
        expect(find('edit-error').text()).toContain('Formato immagine non supportato');
    });

    it('con ESC chiude una cosa alla volta', async () => {
        await openEditForm();
        await chooseFile(new File(['x'], 'foto.jpg', { type: 'image/jpeg' }));
        expect(find('crop').exists()).toBe(true);

        await pressEscape();
        expect(find('crop').exists()).toBe(false);
        expect(find('product-edit-form').exists()).toBe(true);

        await pressEscape();
        expect(find('product-edit-form').exists()).toBe(false);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();

        await pressEscape();
        expect(wrapper.emitted('update:modelValue')).toEqual([[false]]);
    });
});
