import { existsSync } from 'node:fs';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ProductResult from '@/Components/ProductResult.vue';
import { axiosMock, resetTestState, setPageProps } from '@/__tests__/setup.js';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

const ratedProduct = {
    barcode: '8001234567890',
    name: 'Biscotti',
    image_url: '/storage/biscotti.jpg',
    rating: 'gnuf',
    rating_id: 42,
    author_name: 'Marco',
    rated_at: '2020-12-12T10:00:00Z',
};
const unratedProduct = { barcode: '8001234567890', name: 'Biscotti', image_url: '/storage/biscotti.jpg' };

let wrapper;

function mountResult(product, props = {}) {
    wrapper = mount(ProductResult, { props: { modelValue: true, product, ...props } });

    return wrapper;
}

const text = (name) => wrapper.get(`[data-test="${name}"]`).text();
const voteButton = (value) => wrapper.get(`[data-value="${value}"]`);
const activeVotes = () => wrapper.findAll('[data-value][aria-pressed="true"]').map((button) => button.attributes('data-value'));

function mockRateResponse(rating, overrides = {}) {
    axiosMock.post.mockResolvedValueOnce({
        data: { rating: { id: 42, rating, author_name: 'Test User', updated_at: new Date().toISOString(), ...overrides } },
    });
}

function deferred() {
    let resolve;
    const promise = new Promise((done) => { resolve = done; });

    return { promise, resolve };
}

describe('ProductResult', () => {
    beforeEach(() => resetTestState());
    afterEach(() => wrapper?.unmount());

    it('mostra voto, autore e data di un prodotto già valutato senza cercarlo', () => {
        mountResult(ratedProduct);

        expect(text('result-title')).toBe('Gnuf!');
        expect(text('product-name')).toBe('Biscotti');
        expect(text('product-details')).toBe('Parola di Marco, 12 dicembre 2020');
        expect(activeVotes()).toEqual(['gnuf']);
        expect(axiosMock.get).not.toHaveBeenCalled();
    });

    it('usa gli stessi testi al singolare anche se la lista è condivisa', () => {
        mountResult(ratedProduct);
        const soloText = text('result-text');
        wrapper.unmount();

        setPageProps({ active_list_is_shared: true });
        mountResult(ratedProduct);
        expect(text('result-text')).toBe(soloText);
    });

    it('cerca il prodotto quando riceve solo il codice', async () => {
        const response = deferred();
        axiosMock.get.mockReturnValue(response.promise);
        mountResult({ barcode: '8001234567890' });
        await flushPromises();
        expect(text('result-title')).toBe('Codice letto, cerco…');

        response.resolve({ data: { product: { name: 'Pasta', image_url: null }, rating: 'meh', rating_id: 7, author_name: 'Test User' } });
        await flushPromises();

        expect(axiosMock.get).toHaveBeenCalledExactlyOnceWith('/product/8001234567890');
        expect(text('result-title')).toBe('Meh…');
        expect(text('product-details')).toBe('Parola tua');
    });

    it('salva il voto al tocco e lo segnala alla pagina alla chiusura', async () => {
        mockRateResponse('ok');
        mountResult(ratedProduct);

        await voteButton('ok').trigger('click');
        await flushPromises();

        expect(axiosMock.post).toHaveBeenCalledExactlyOnceWith('/rate', { barcode: '8001234567890', value: 'ok' });
        expect(axiosMock.put).not.toHaveBeenCalled();
        expect(activeVotes()).toEqual(['ok']);
        expect(text('vote-saved')).toContain('Voto cambiato!');
        expect(text('product-details')).toContain('Parola tua');
        expect(wrapper.emitted('saved')).toBeUndefined();

        await wrapper.setProps({ modelValue: false });
        expect(wrapper.emitted('saved')).toHaveLength(1);
    });

    it.each(['gnuf', 'ok', 'meh', 'bleah'])('mostra sulla scheda il coniglio del voto "%s"', (rating) => {
        mountResult({ ...ratedProduct, rating });

        const source = wrapper.get('[data-test="result-mascot"]').attributes('src');
        expect(source).toBe(`/img/mascot-${rating}.webp`);
        expect(existsSync(`public${source}`)).toBe(true);
    });

    it('non segnala modifiche se si chiude senza cambiare nulla', async () => {
        mountResult(ratedProduct);

        await voteButton('gnuf').trigger('click');
        await wrapper.setProps({ modelValue: false });

        expect(axiosMock.post).not.toHaveBeenCalled();
        expect(wrapper.emitted('saved')).toBeUndefined();
    });

    it('annulla un cambio ripristinando il voto precedente', async () => {
        mockRateResponse('bleah');
        mockRateResponse('gnuf');
        mountResult(ratedProduct);
        await voteButton('bleah').trigger('click');
        await flushPromises();

        await wrapper.get('[data-test="undo"]').trigger('click');
        await flushPromises();

        expect(axiosMock.post).toHaveBeenLastCalledWith('/rate', { barcode: '8001234567890', value: 'gnuf' });
        expect(activeVotes()).toEqual(['gnuf']);
        expect(wrapper.find('[data-test="undo"]').exists()).toBe(false);
    });

    it.each([
        ['già in archivio o trovato su Open Food Facts', { name: 'Focaccia', image_url: null }, 'Dai un voto', false],
        ['senza un nome conosciuto', { name: null, image_url: null }, 'scrivilo tu', true],
    ])('un prodotto mai votato %s', async (_, product, expectedText, asksName) => {
        axiosMock.get.mockResolvedValue({ data: { product, rating: null } });
        mountResult({ barcode: '8001234567890' });
        await flushPromises();

        expect(text('result-title')).toBe('Mai provato!');
        expect(text('result-text')).toContain(expectedText);
        expect(wrapper.find('[data-test="product-name-input"]').exists()).toBe(asksName);
    });

    it('annulla il primo voto eliminandolo', async () => {
        mockRateResponse('ok', { id: 99 });
        axiosMock.delete.mockResolvedValue({});
        mountResult(unratedProduct);
        expect(text('result-title')).toBe('Mai provato!');
        await voteButton('ok').trigger('click');
        await flushPromises();
        expect(text('vote-saved')).toContain('Voto salvato!');

        await wrapper.get('[data-test="undo"]').trigger('click');
        await flushPromises();

        expect(axiosMock.delete).toHaveBeenCalledExactlyOnceWith('/api/rate/99');
        expect(activeVotes()).toEqual([]);
        expect(text('result-title')).toBe('Mai provato!');
    });

    it('torna al voto precedente e lo spiega se il salvataggio fallisce', async () => {
        axiosMock.post.mockRejectedValue(new Error('Network Error'));
        mountResult(ratedProduct);

        await voteButton('meh').trigger('click');
        await flushPromises();

        expect(activeVotes()).toEqual(['gnuf']);
        expect(text('result-error')).toContain('Voto non salvato');
        expect(text('product-details')).toContain('Marco');
    });

    it('ignora altri tocchi mentre salva', async () => {
        axiosMock.post.mockReturnValue(new Promise(() => {}));
        mountResult(ratedProduct);

        await voteButton('meh').trigger('click');
        await voteButton('ok').trigger('click');

        expect(axiosMock.post).toHaveBeenCalledTimes(1);
    });

    it('chiede il nome che manca prima di accettare il voto', async () => {
        axiosMock.get.mockResolvedValue({ data: { product: { name: null, image_url: null }, rating: null, not_found: true } });
        axiosMock.put.mockResolvedValue({ data: {} });
        mockRateResponse('ok');
        mountResult({ barcode: '8001234567890' });
        await flushPromises();

        await voteButton('ok').trigger('click');
        expect(axiosMock.post).not.toHaveBeenCalled();

        await wrapper.get('[data-test="product-name-input"]').setValue('  Taralli ');
        await voteButton('ok').trigger('click');
        await flushPromises();

        expect(axiosMock.put).toHaveBeenCalledExactlyOnceWith('/product/8001234567890', { name: 'Taralli' });
        expect(axiosMock.post).toHaveBeenCalledExactlyOnceWith('/rate', { barcode: '8001234567890', value: 'ok' });
        expect(text('product-name')).toBe('Taralli');
    });

    it('permette di correggere il codice di un prodotto sconosciuto solo se la pagina lo prevede', async () => {
        axiosMock.get.mockResolvedValue({ data: { product: { name: null }, rating: null, not_found: true } });
        mountResult({ barcode: '8001234567890' });
        await flushPromises();
        expect(wrapper.find('[data-test="edit-barcode"]').exists()).toBe(false);

        await wrapper.setProps({ canEditBarcode: true });
        await wrapper.get('[data-test="edit-barcode"]').trigger('click');

        expect(wrapper.emitted('edit-barcode')).toEqual([['8001234567890']]);
        expect(wrapper.emitted('update:modelValue')).toEqual([[false]]);
    });

    it('riprova la ricerca fallita con lo stesso codice', async () => {
        axiosMock.get.mockRejectedValueOnce(new Error('Network Error'));
        axiosMock.get.mockResolvedValueOnce({ data: { product: { name: 'Pasta', image_url: null }, rating: null } });
        mountResult({ barcode: '8001234567890' });
        await flushPromises();
        expect(text('result-text')).toContain('connessione');

        await wrapper.get('[data-test="retry"]').trigger('click');
        await flushPromises();

        expect(axiosMock.get).toHaveBeenCalledTimes(2);
        expect(axiosMock.get).toHaveBeenLastCalledWith('/product/8001234567890');
        expect(text('product-name')).toBe('Pasta');
    });

    it('dice quanto aspettare se OpenFoodFacts è sovraccarico', async () => {
        axiosMock.get.mockRejectedValue({
            response: { status: 502, data: { code: 'OFF_LOOKUP_FAILED', details: { error_code: 'OFF_RATE_LIMITED', retry_after: 30 } } },
        });
        mountResult({ barcode: '8001234567890' });
        await flushPromises();

        expect(text('result-text')).toContain('circa 30 secondi');
    });

    it('ignora la risposta di una ricerca superata da un altro prodotto', async () => {
        const slow = deferred();
        axiosMock.get.mockReturnValueOnce(slow.promise);
        mountResult({ barcode: '111' });

        await wrapper.setProps({ product: ratedProduct });
        slow.resolve({ data: { product: { name: 'Altro' }, rating: 'bleah' } });
        await flushPromises();

        expect(text('product-name')).toBe('Biscotti');
        expect(activeVotes()).toEqual(['gnuf']);
    });

    it('segnala il voto anche se il salvataggio finisce dopo la chiusura', async () => {
        const response = deferred();
        axiosMock.post.mockReturnValue(response.promise);
        mountResult(ratedProduct);

        await voteButton('ok').trigger('click');
        await wrapper.setProps({ modelValue: false });
        expect(wrapper.emitted('saved')).toBeUndefined();

        response.resolve({ data: { rating: { id: 42 } } });
        await flushPromises();
        expect(wrapper.emitted('saved')).toHaveLength(1);
    });

    it('si chiude con ESC, con il tasto Indietro e toccando lo sfondo', async () => {
        mountResult(ratedProduct);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await wrapper.get('dialog').trigger('cancel');
        await wrapper.get('dialog').trigger('click');
        await wrapper.get('[data-test="product-name"]').trigger('click');

        expect(wrapper.emitted('update:modelValue')).toEqual([[false], [false], [false]]);
    });
});
