import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import ProductListPage from '@/Pages/Product/List.vue';
import { axiosMock, resetTestState, setPageProps } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));
const RATINGS_URL = '/api/ratings?per_page=100&list_id=7';
const PRODUCTS_URL = '/api/products?per_page=100';

const pasta = { id: 1, name: 'Pasta', barcode: '111', image_url: null };
const latte = { id: 2, name: 'Latte', barcode: '222', image_url: null };
const piadina = { id: 3, name: 'Piadina', barcode: '333', image_url: null };

let wrapper;
const names = () => wrapper.findAll('[data-test="product-card"]').map((row) => row.get('.font-semibold').text());
const filterBy = (value) => wrapper.get(`[data-filter="${value}"]`).trigger('click');
const search = (value) => wrapper.get('[data-test="search"]').setValue(value);
const result = () => wrapper.getComponent({ name: 'ProductResult' });

async function mountPage(responses = {}) {
    const pages = {
        [RATINGS_URL]: {
            data: [
                { id: 10, product: pasta, rating: 'ok', author_name: 'Marco', updated_at: '2020-03-02T10:00:00Z' },
                { id: 11, product: latte, rating: 'bleah', author_name: 'Test User', updated_at: '2020-05-02T10:00:00Z' },
            ],
        },
        [PRODUCTS_URL]: { data: [pasta, latte, piadina] },
        ...responses,
    };
    axiosMock.get.mockImplementation((url) => Promise.resolve({ data: pages[url] }));
    wrapper = mount(ProductListPage, { global: { stubs: { ProductResult: true } } });
    await flushPromises();
}

describe('Product/List page', () => {
    beforeEach(() => {
        resetTestState();
        setPageProps({ active_list: { id: 7, name: 'Attiva' } });
    });

    it('elenca i prodotti votati con autore, data e codice, senza scaricare il catalogo', async () => {
        await mountPage();

        expect(names()).toEqual(['Latte', 'Pasta']);
        expect(wrapper.text()).toContain('Marco, 2 marzo 2020');
        expect(wrapper.text()).toContain('Tu, 2 maggio 2020');
        expect(wrapper.findAll('[data-test="product-barcode"]').map((code) => code.text())).toEqual(['EAN: 222', 'EAN: 111']);
        expect(axiosMock.get).toHaveBeenCalledExactlyOnceWith(RATINGS_URL);
    });

    it('carica tutte le pagine di valutazioni', async () => {
        await mountPage({
            [RATINGS_URL]: { data: [{ product: pasta, rating: 'ok' }], last_page: 2 },
            [`${RATINGS_URL}&page=2`]: { data: [{ product: latte, rating: 'ok' }], last_page: 2 },
        });

        expect(names()).toHaveLength(2);
    });

    it('filtra per voto e mostra a richiesta i prodotti senza voto', async () => {
        await mountPage();

        await filterBy('bleah');
        expect(names()).toEqual(['Latte']);

        await filterBy('unrated');
        await flushPromises();
        expect(names()).toEqual(['Piadina']);
    });

    it('ordina per nome, voto e data', async () => {
        await mountPage();

        await wrapper.get('[data-sort="rating"]').trigger('click');
        expect(names()).toEqual(['Pasta', 'Latte']);
        await wrapper.get('[data-sort="recent"]').trigger('click');
        expect(names()).toEqual(['Latte', 'Pasta']);
    });

    it('dice che un nome non è mai stato provato e lo cerca tra i prodotti senza voto', async () => {
        await mountPage();

        await search('pas');
        expect(names()).toEqual(['Pasta']);

        await search('piadin');
        expect(wrapper.get('[data-test="empty"]').text()).toContain('Mai provato!');

        await wrapper.get('[data-test="search-unrated"]').trigger('click');
        await flushPromises();
        expect(names()).toEqual(['Piadina']);
    });

    it('apre subito un EAN-13 completo e a richiesta gli altri codici', async () => {
        await mountPage();

        await search('4006381333931');
        expect(result().props()).toMatchObject({ modelValue: true, product: { barcode: '4006381333931' } });

        await search('96385074');
        expect(result().props('product').barcode).toBe('4006381333931');
        await wrapper.get('[data-test="open-barcode"]').trigger('click');
        expect(result().props('product').barcode).toBe('96385074');
    });

    it('apre il prodotto con il suo voto e ricarica l elenco dopo una modifica', async () => {
        await mountPage();
        await wrapper.findAll('[data-test="product-card"]')[1].trigger('click');

        expect(result().props('modelValue')).toBe(true);
        expect(result().props('product')).toMatchObject({ barcode: '111', name: 'Pasta', rating: 'ok', rating_id: 10 });

        axiosMock.get.mockClear();
        result().vm.$emit('saved');
        await flushPromises();
        expect(axiosMock.get).toHaveBeenCalledWith(RATINGS_URL);
    });
});
