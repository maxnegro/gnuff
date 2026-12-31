import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProductRatingModal from '@/Components/ProductRatingModal.vue';
import { useToast } from '@/composables/useToast';
import { axiosMock, resetTestState } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

vi.mock('@/composables/useImageCropper', () => ({
    useImageCropper: () => ({
        image: { value: { width: 400, height: 300 } },
        zoom: { value: 1 },
        panX: { value: 0 },
        panY: { value: 0 },
        isLoading: { value: false },
        error: { value: null },
        maxZoom: { value: 3 },
        minZoom: { value: 0.5 },
        initCanvas: vi.fn(() => true),
        draw: vi.fn(),
        setZoom: vi.fn(),
        setPan: vi.fn(),
        reset: vi.fn(),
        getCroppedImage: vi.fn(() => 'data:image/jpeg;base64,croppedimage'),
        getImageDimensions: vi.fn(() => ({ width: 400, height: 300 })),
        loadImageFromBase64: vi.fn().mockResolvedValue(undefined),
        loadImageFromFile: vi.fn().mockResolvedValue(undefined),
    }),
}));

describe('ProductRatingModal', () => {
    beforeEach(() => {
        resetTestState();
        useToast().clear();
    });

    it('recupera il prodotto già valutato da EAN, mostra prima read-only e passa a modifica al click', async () => {
        axiosMock.get.mockResolvedValue({
            data: {
                product: {
                    name: 'Yogurt',
                    image_url: 'https://example.test/yogurt.jpg',
                },
                rating: 'gnuf',
                rating_id: 99,
            },
        });

        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
            },
        });

        await wrapper.get('input[placeholder="EAN (barcode)"]').setValue('800123');
        await wrapper.get('form').trigger('submit.prevent');
        await flushPromises();

        expect(axiosMock.get).toHaveBeenCalledWith('/product/800123');
        expect(wrapper.find('[data-test="readonly-product-view"]').exists()).toBe(true);
        expect(wrapper.text()).toContain('Yogurt');
        expect(wrapper.text()).toContain('EAN: 800123');
        expect(wrapper.text()).toContain('Valutazione attuale');
        expect(wrapper.text()).toContain('Gnuf');
        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(false);

        await wrapper.get('[data-test="edit-rating-btn"]').trigger('click');

        expect(wrapper.find('[data-test="readonly-product-view"]').exists()).toBe(false);
        expect(wrapper.get('[role="radio"][data-value="gnuf"]').attributes('aria-checked')).toBe('true');
        expect(wrapper.find('[data-test="remove-rating"]').exists()).toBe(true);
    });

    it('recupera un prodotto non valutato da EAN e passa direttamente allo step dati', async () => {
        axiosMock.get.mockResolvedValue({
            data: {
                product: {
                    name: 'Biscotti',
                    image_url: 'https://example.test/biscotti.jpg',
                },
                rating: null,
            },
        });

        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
            },
        });

        await wrapper.get('input[placeholder="EAN (barcode)"]').setValue('800999');
        await wrapper.get('form').trigger('submit.prevent');
        await flushPromises();

        expect(wrapper.find('[data-test="readonly-product-view"]').exists()).toBe(false);
        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true);
    });

    it('non cerca un codice incompleto finché non lo chiede l utente', async () => {
        axiosMock.get.mockResolvedValue({ data: { product: { name: 'Pasta' }, rating: null } });
        const wrapper = mount(ProductRatingModal, { props: { modelValue: true } });
        const input = wrapper.get('input[placeholder="EAN (barcode)"]');

        vi.useFakeTimers();
        await input.setValue('400638133');
        vi.advanceTimersByTime(5000);
        vi.useRealTimers();
        expect(axiosMock.get).not.toHaveBeenCalled();

        await input.setValue('4006381333931');
        await flushPromises();

        expect(axiosMock.get).toHaveBeenCalledExactlyOnceWith('/product/4006381333931');
        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true);
    });

    it('segnala un codice inesistente e permette di correggerlo o di aggiungere il prodotto', async () => {
        axiosMock.get.mockResolvedValue({
            data: { product: { barcode: '80012345', name: null, image_url: null }, rating: null, not_found: true },
        });
        const wrapper = mount(ProductRatingModal, { props: { modelValue: true } });
        const input = wrapper.get('input[placeholder="EAN (barcode)"]');

        await input.setValue('80012345');
        await wrapper.get('form').trigger('submit.prevent');
        await flushPromises();

        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(false);
        expect(wrapper.get('[data-test="product-not-found"]').text()).toContain('Nessun prodotto con questo codice');

        await input.setValue('80012346');
        expect(wrapper.find('[data-test="product-not-found"]').exists()).toBe(false);

        await wrapper.get('form').trigger('submit.prevent');
        await flushPromises();
        await wrapper.get('[data-test="product-not-found"] button').trigger('click');

        expect(wrapper.text()).toContain('EAN: 80012346');
        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true);
    });

    it('ignora la risposta di una ricerca superata da una nuova apertura', async () => {
        let resolveLookup;
        axiosMock.get.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
        const wrapper = mount(ProductRatingModal, { props: { modelValue: true } });
        await wrapper.get('input[placeholder="EAN (barcode)"]').setValue('4006381333931');

        await wrapper.setProps({ modelValue: false });
        await wrapper.setProps({ modelValue: true });
        resolveLookup({ data: { product: { name: 'Pasta' }, rating: 'ok', rating_id: 1 } });
        await flushPromises();

        expect(wrapper.find('input[placeholder="EAN (barcode)"]').exists()).toBe(true);
        expect(wrapper.find('[data-test="readonly-product-view"]').exists()).toBe(false);
    });

    it('mostra prima read-only quando readOnlyIfRated è true (flusso Scanner)', async () => {
        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: false,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: 'https://example.test/yogurt.jpg',
                    rating: 'ok',
                },
                ratingId: 42,
                readOnlyIfRated: true,
            },
        });

        await wrapper.setProps({ modelValue: true });
        await flushPromises();

        expect(wrapper.find('[data-test="readonly-product-view"]').exists()).toBe(true);
        expect(wrapper.text()).toContain('Ok');

        await wrapper.get('[data-test="edit-rating-btn"]').trigger('click');
        expect(wrapper.get('[role="radio"][data-value="ok"]').attributes('aria-checked')).toBe('true');
    });

    it('salva la valutazione ed emette gli eventi di chiusura', async () => {
        axiosMock.put.mockResolvedValue({ data: {} });
        axiosMock.post.mockResolvedValue({ data: {} });

        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: 'https://example.test/yogurt.jpg',
                    rating: 'ok',
                },
            },
        });

        await flushPromises();
        await wrapper.get('[role="radio"][data-value="gnuf"]').trigger('click');
        await wrapper.get('form').trigger('submit.prevent');
        await flushPromises();

        expect(axiosMock.put).toHaveBeenCalledWith('/product/800123', {
            name: 'Yogurt',
            image_url: 'https://example.test/yogurt.jpg',
        });
        expect(axiosMock.post).toHaveBeenCalledWith('/rate', {
            barcode: '800123',
            value: 'gnuf',
        });
        expect(useToast().message.value).toBe('Valutazione salvata!');
        expect(wrapper.emitted().saved).toBeTruthy();
        expect(wrapper.emitted()['update:modelValue']).toContainEqual([false]);
    });

    it('mostra il pulsante Rimuovi valutazione quando ratingId è presente', async () => {
        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: 'https://example.test/yogurt.jpg',
                    rating: 'ok',
                },
                ratingId: 42,
            },
        });

        await flushPromises();
        const removeButton = wrapper.find('[data-test="remove-rating"]');
        expect(removeButton.exists()).toBe(true);
        expect(removeButton.text()).toContain('Rimuovi valutazione');
    });

    it('elimina la valutazione quando clicca il pulsante Rimuovi', async () => {
        axiosMock.delete.mockResolvedValue({ data: { message: 'Valutazione eliminata' } });

        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: 'https://example.test/yogurt.jpg',
                    rating: 'ok',
                },
                ratingId: 42,
            },
        });

        await flushPromises();
        await wrapper.get('[data-test="remove-rating"]').trigger('click');
        await flushPromises();

        expect(axiosMock.delete).toHaveBeenCalledWith('/api/rate/42');
        expect(wrapper.emitted().saved).toBeTruthy();
        expect(wrapper.emitted()['update:modelValue']).toContainEqual([false]);
    });

    it('annulla la rimozione ripristinando il voto salvato, non quello appena toccato', async () => {
        axiosMock.delete.mockResolvedValue({ data: {} });
        axiosMock.post.mockResolvedValue({ data: {} });
        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: { barcode: '800123', name: 'Yogurt', image_url: '/storage/yogurt.jpg', rating: 'ok' },
                ratingId: 42,
            },
        });

        await wrapper.get('[role="radio"][data-value="bleah"]').trigger('click');
        await wrapper.get('[data-test="remove-rating"]').trigger('click');
        await flushPromises();
        useToast().runAction();
        await flushPromises();

        expect(axiosMock.post).toHaveBeenCalledExactlyOnceWith('/rate', { barcode: '800123', value: 'ok' });
        expect(wrapper.emitted().saved).toHaveLength(2);
        expect(useToast().message.value).toBe('Valutazione ripristinata');
    });

    it('non assegna a un prodotto l immagine recuperata per un altro', async () => {
        let resolveLookup;
        axiosMock.get.mockReturnValueOnce(new Promise((resolve) => { resolveLookup = resolve; }));
        const wrapper = mount(ProductRatingModal, { props: { modelValue: false, initialStep: 'dati' } });
        await wrapper.setProps({ modelValue: true, initialForm: { barcode: '111', name: 'Pasta', image_url: '', rating: 'ok' } });
        await flushPromises();

        await wrapper.setProps({ modelValue: false });
        await wrapper.setProps({ modelValue: true, initialForm: { barcode: '222', name: 'Latte', image_url: '/storage/latte.jpg', rating: 'ok' } });
        resolveLookup({ data: { product: { name: 'Pasta', image_url: '/storage/pasta.jpg' } } });
        await flushPromises();

        expect(wrapper.get('img[alt="Immagine di Latte"]').attributes('src')).toBe('/storage/latte.jpg');
    });

    it('mostra il pulsante Cambia quando c è un immagine', async () => {
        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: 'https://example.test/yogurt.jpg',
                    rating: 'ok',
                },
            },
        });

        await flushPromises();
        const changeBtn = wrapper.find('button');
        const cambiaBtns = wrapper.findAll('button').filter((b) => b.text().includes('Cambia'));

        expect(cambiaBtns.length).toBeGreaterThan(0);
    });

    it('mostra i pulsanti File e Fotocamera per upload immagine', async () => {
        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: '',
                    rating: 'ok',
                },
            },
        });

        await flushPromises();
        // Click "Cambia Immagine" button to show upload controls
        const cambiaBtn = wrapper.findAll('button').find((b) => b.text().includes('Cambia'));
        if (cambiaBtn) {
            await cambiaBtn.trigger('click');
            await flushPromises();
        }

        // Check that file and camera inputs exist
        const fileInput = wrapper.find('input[type="file"]');
        expect(fileInput.exists()).toBe(true);
    });

    it('gestisce l upload immagine con Base64', async () => {
        axiosMock.post.mockResolvedValue({
            data: {
                success: true,
                image_url: '/storage/products/ab/cd/800123-image.jpg',
            },
        });

        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: '',
                    rating: 'ok',
                },
            },
        });

        await flushPromises();

        // Simulate cropped image confirmation
        await wrapper.vm.handleImageCropConfirm('data:image/jpeg;base64,croppeddata');
        await flushPromises();

        expect(axiosMock.post).toHaveBeenCalledWith('/product/800123/image', {
            image_base64: 'data:image/jpeg;base64,croppeddata',
        });
    });

    it('gestisce errori durante l upload immagine', async () => {
        axiosMock.post.mockRejectedValue({
            response: {
                data: { message: 'Errore durante l upload dell immagine' },
            },
        });

        const wrapper = mount(ProductRatingModal, {
            props: {
                modelValue: true,
                initialStep: 'dati',
                initialForm: {
                    barcode: '800123',
                    name: 'Yogurt',
                    image_url: '',
                    rating: 'ok',
                },
            },
        });

        await flushPromises();

        await wrapper.vm.handleImageCropConfirm('data:image/jpeg;base64,croppeddata');
        await flushPromises();

        expect(wrapper.vm.manualFormError).toContain('Errore');
    });
});