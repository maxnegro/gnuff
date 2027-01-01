import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductResult from '@/Components/ProductResult.vue';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import ProductListPage from '@/Pages/Product/List.vue';
import { clearOfflineCopy, fetchVotes, rememberProduct, savedVotes } from '@/utils/offline';
import { axiosMock, resetTestState } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));
const networkError = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const pasta = { barcode: '111', name: 'Pasta', image_url: null };
const rating = (value) => ({ id: 10, product: pasta, rating: value, author_name: 'Marco', updated_at: '2020-03-02T10:00:00Z' });

let wrapper;
const text = (name) => wrapper.get(`[data-test="${name}"]`).text();

async function saveVotes() {
    axiosMock.get.mockResolvedValueOnce({ data: { data: [rating('bleah')] } });
    await fetchVotes(1);
    axiosMock.get.mockReset();
}

async function openBarcode(barcode) {
    wrapper = mount(ProductResult, { props: { modelValue: true, product: { barcode } } });
    await flushPromises();
}

describe('voti salvati per quando manca la connessione', () => {
    beforeEach(() => resetTestState());
    afterEach(() => {
        vi.useRealTimers();
        wrapper?.unmount();
        wrapper = null;
    });

    it('mostra il voto salvato se il server non risponde', async () => {
        await saveVotes();
        axiosMock.get.mockRejectedValue(networkError);
        await openBarcode('111');

        expect(text('result-title')).toBe('Bleah!');
        expect(text('product-name')).toBe('Pasta');
        expect(text('saved-vote')).toContain('Non riesco a collegarmi');
    });

    it('con poca linea non resta in attesa di un voto che ha già', async () => {
        await saveVotes();
        axiosMock.get.mockReturnValue(new Promise(() => {}));
        vi.useFakeTimers();
        wrapper = mount(ProductResult, { props: { modelValue: true, product: { barcode: '111' } } });
        await vi.advanceTimersByTimeAsync(2500);

        expect(text('result-title')).toBe('Bleah!');
    });

    it('preferisce la risposta del server alla copia', async () => {
        await saveVotes();
        axiosMock.get.mockResolvedValue({ data: { product: pasta, rating: 'gnuf', rating_id: 10 } });
        await openBarcode('111');

        expect(text('result-title')).toBe('Gnuff!');
        expect(wrapper.find('[data-test="saved-vote"]').exists()).toBe(false);
    });

    it('distingue un prodotto assente dai voti salvati da una ricerca riuscita', async () => {
        await saveVotes();
        axiosMock.get.mockRejectedValue(networkError);
        await openBarcode('999');

        expect(text('result-title')).toBe('Uffa!');
        expect(text('result-text')).toContain('Tra i voti salvati qui, questo prodotto non c\'è.');
    });

    it('riporta nella copia un voto appena dato', async () => {
        await saveVotes();
        axiosMock.get.mockResolvedValue({ data: { product: pasta, rating: 'bleah', rating_id: 10 } });
        axiosMock.post.mockResolvedValue({ data: { rating: { id: 10, author_name: 'Test User' } } });
        await openBarcode('111');
        await wrapper.get('[data-value="ok"]').trigger('click');
        await flushPromises();

        expect(savedVotes(1).products).toMatchObject([{ barcode: '111', name: 'Pasta', rating: 'ok', rating_id: 10 }]);
    });

    it('una risposta partita prima di un voto non lo sovrascrive', async () => {
        await saveVotes();
        let respond;
        axiosMock.get.mockReturnValue(new Promise((resolve) => { respond = resolve; }));
        const request = fetchVotes(1);
        rememberProduct(1, { ...pasta, rating: 'gnuf' });
        respond({ data: { data: [rating('bleah')] } });
        await request;

        expect(savedVotes(1).products[0].rating).toBe('gnuf');
    });

    it('un voto rimosso sparisce dalla copia', async () => {
        await saveVotes();
        rememberProduct(1, { ...pasta, rating: '' });

        expect(savedVotes(1).products).toEqual([]);
    });

    it('non usa i voti di un\'altra lista né quelli di chi è uscito', async () => {
        await saveVotes();
        expect(savedVotes(2)).toBeNull();

        clearOfflineCopy();
        expect(savedVotes(1)).toBeNull();
    });

    it('la pagina Prodotti elenca i voti salvati e lo dice', async () => {
        await saveVotes();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        axiosMock.get.mockRejectedValue(networkError);
        wrapper = mount(ProductListPage, { global: { stubs: { ProductResult: true } } });
        await flushPromises();

        expect(wrapper.get('[data-test="product-card"]').text()).toContain('Pasta');
        expect(text('saved-votes')).toContain('Non riesco a collegarmi');

        axiosMock.get.mockResolvedValue({ data: { data: [rating('gnuf')] } });
        window.dispatchEvent(new Event('online'));
        await flushPromises();
        expect(wrapper.find('[data-test="saved-votes"]').exists()).toBe(false);
    });

    it('il layout prepara la copia all\'apertura', async () => {
        axiosMock.get.mockResolvedValue({ data: { data: [rating('ok')] } });
        wrapper = mount(AuthenticatedLayout);
        await flushPromises();

        expect(savedVotes(1).products[0].rating).toBe('ok');
    });
});
