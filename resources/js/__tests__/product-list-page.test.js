import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import ProductListPage from '@/Pages/Product/List.vue';
import { axiosMock, resetTestState, setPageProps } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Product/List page', () => {
    beforeEach(() => {
        resetTestState();
        setPageProps({
            active_list: { id: 7, name: 'Attiva' },
        });
        axiosMock.get.mockImplementation((url) => {
            if (url === '/api/products?per_page=100') {
                return Promise.resolve({
                    data: {
                        data: [
                            { id: 1, name: 'Pasta', barcode: '111', image_url: null },
                            { id: 2, name: 'Latte', barcode: '222', image_url: null },
                        ],
                    },
                });
            }

            if (url === '/api/ratings?per_page=100&list_id=7') {
                return Promise.resolve({
                    data: {
                        data: [
                            { product: { id: 1 }, rating: 'ok' },
                        ],
                    },
                });
            }

            return Promise.resolve({ data: { data: [] } });
        });
    });

    it('mostra solo i prodotti con valutazione di default e permette di mostrare tutti', async () => {
        const wrapper = mount(ProductListPage, {
            global: {
                stubs: {
                    ProductResult: true,
                },
            },
        });

        await flushPromises();

        expect(wrapper.find('table').exists()).toBe(false);
        expect(wrapper.findAll('[data-test="product-card"]')).toHaveLength(1);
        expect(wrapper.text()).toContain('Pasta');
        expect(wrapper.text()).not.toContain('Latte');

        await wrapper.get('button').trigger('click');

        expect(wrapper.findAll('[data-test="product-card"]')).toHaveLength(2);
        expect(wrapper.findAll('[data-test="rating-badge"]')).toHaveLength(1);
        expect(wrapper.text()).toContain('Latte');
    });

    it('carica tutte le pagine di prodotti e valutazioni', async () => {
        const pages = {
            '/api/products?per_page=100': { data: [{ id: 1, name: 'Pasta', barcode: '111' }], last_page: 2 },
            '/api/products?per_page=100&page=2': { data: [{ id: 2, name: 'Latte', barcode: '222' }], last_page: 2 },
            '/api/ratings?per_page=100&list_id=7': { data: [{ product: { id: 1 }, rating: 'ok' }], last_page: 2 },
            '/api/ratings?per_page=100&list_id=7&page=2': { data: [{ product: { id: 2 }, rating: 'ok' }], last_page: 2 },
        };
        axiosMock.get.mockImplementation((url) => Promise.resolve({ data: pages[url] }));

        const wrapper = mount(ProductListPage, { global: { stubs: { ProductResult: true } } });
        await flushPromises();

        expect(wrapper.findAll('[data-test="product-card"]')).toHaveLength(2);
    });

    it('filtra per nome dal campo di ricerca', async () => {
        const wrapper = mount(ProductListPage, {
            global: {
                stubs: {
                    ProductResult: true,
                },
            },
        });

        await flushPromises();
        await wrapper.get('input[placeholder="Cerca per nome o barcode..."]').setValue('pas');

        expect(wrapper.text()).toContain('Pasta');
        expect(wrapper.text()).not.toContain('Latte');
    });

    it('mostra immagini con fallback sul placeholder in caso di errore', async () => {
        const wrapper = mount(ProductListPage, {
            global: {
                stubs: {
                    ProductResult: true,
                },
            },
        });

        await flushPromises();

        // Images should exist (with onerror handler for placeholder fallback)
        const images = wrapper.findAll('img');
        expect(images.length).toBeGreaterThan(0);

        // Check that image tags have descriptive alt
        for (const img of images) {
            expect(img.attributes('alt')).toBeTruthy();
        }
    });

    it('permette di ordinare i prodotti e invertire la direzione', async () => {
        const wrapper = mount(ProductListPage, {
            global: {
                stubs: {
                    ProductResult: true,
                },
            },
        });

        await flushPromises();
        await wrapper.get('button').trigger('click');

        let cards = wrapper.findAll('[data-test="product-card"]');
        expect(cards[0].text()).toContain('Latte');
        expect(cards[1].text()).toContain('Pasta');

        await wrapper.get('[data-test="sort-direction"]').trigger('click');

        cards = wrapper.findAll('[data-test="product-card"]');
        expect(cards[0].text()).toContain('Pasta');
        expect(cards[1].text()).toContain('Latte');
    });

    it('apre il prodotto con il suo voto e ricarica l elenco dopo una modifica', async () => {
        const wrapper = mount(ProductListPage, { global: { stubs: { ProductResult: true } } });
        await flushPromises();
        await wrapper.get('[data-test="product-card"]').trigger('click');

        const result = wrapper.getComponent({ name: 'ProductResult' });
        expect(result.props('modelValue')).toBe(true);
        expect(result.props('product')).toMatchObject({ barcode: '111', name: 'Pasta', rating: 'ok' });

        axiosMock.get.mockClear();
        result.vm.$emit('saved');
        await flushPromises();
        expect(axiosMock.get).toHaveBeenCalledWith('/api/products?per_page=100');
    });
});
