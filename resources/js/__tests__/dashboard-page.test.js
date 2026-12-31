import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import Dashboard from '@/Pages/Dashboard.vue';
import { axiosMock, resetTestState, setPageProps } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Dashboard page', () => {
    beforeEach(() => {
        resetTestState();
    });

    it('apre subito un prodotto senza immagine, senza attendere il server', async () => {
        axiosMock.get.mockReturnValue(new Promise(() => {}));
        setPageProps({
            ratings: [
                { id: 5, rating: 'ok', updated_at: '2026-12-31T10:00:00Z', product: { barcode: '800123', name: 'Yogurt', image_url: null } },
            ],
        });
        const wrapper = mount(Dashboard);

        expect(wrapper.get('[data-test="rating-badge"]').text()).toContain('Ok');
        await wrapper.get('.app-product-card').trigger('click');

        expect(wrapper.get('[data-test="product-name"]').text()).toBe('Yogurt');
        expect(wrapper.get('[data-value="ok"]').attributes('aria-pressed')).toBe('true');
    });

    it('cerca il codice scritto a mano e permette di correggerlo', async () => {
        axiosMock.get.mockResolvedValue({ data: { product: { name: null }, rating: null, not_found: true } });
        const wrapper = mount(Dashboard);

        await wrapper.get('[data-test="open-barcode-entry"]').trigger('click');
        await wrapper.get('[data-test="barcode-input"]').setValue('4006381333931');
        await flushPromises();
        expect(axiosMock.get).toHaveBeenCalledExactlyOnceWith('/product/4006381333931');

        await wrapper.get('[data-test="edit-barcode"]').trigger('click');
        await flushPromises();
        expect(wrapper.get('[data-test="barcode-input"]').element.value).toBe('4006381333931');
    });
});
