import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import Dashboard from '@/Pages/Dashboard.vue';
import { axiosMock, resetTestState, setPageProps } from '@/__tests__/setup.js';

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

        await wrapper.get('.app-product-card').trigger('click');

        expect(wrapper.get('[role="dialog"]').text()).toContain('EAN: 800123');
        expect(wrapper.get('[role="radio"][data-value="ok"]').attributes('aria-checked')).toBe('true');
    });
});
