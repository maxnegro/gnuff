import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProductListIndex from '@/Pages/ProductList/Index.vue';
import { inertiaRouter, resetTestState, setPageProps } from '@/__tests__/setup.js';
import indexSource from '@/Pages/ProductList/Index.vue?raw';

describe('ProductList/Index', () => {
    beforeEach(() => {
        resetTestState();
        setPageProps({
            user: { id: 10, name: 'Mario' },
            auth: { user: { id: 10, name: 'Mario', email: 'mario@example.com' } },
            owned: [
                {
                    id: 1,
                    name: 'Dispensa',
                    owner_id: 10,
                    users: [{ id: 10, name: 'Mario' }],
                    products: [{ id: 100, name: 'Pasta' }],
                },
            ],
            shared: [
                {
                    id: 1,
                    name: 'Dispensa',
                    owner_id: 10,
                    users: [{ id: 10, name: 'Mario' }],
                    products: [{ id: 100, name: 'Pasta' }],
                },
            ],
            invitations: [
                { list_id: 5, list_name: 'Casa', owner_name: 'Giulia' },
            ],
        });
    });

    it('deduplica le liste e mostra gli inviti ricevuti', () => {
        const wrapper = mount(ProductListIndex);

        expect(wrapper.text()).toContain('Le mie liste');
        expect(wrapper.text()).toContain('Dispensa');
        expect(wrapper.text()).toContain('Inviti ricevuti');
        expect(wrapper.text()).toContain('Casa da Giulia');
        expect(wrapper.findAll('button').filter((button) => button.text() === 'Rinomina')).toHaveLength(1);
    });

    it('accetta e rifiuta un invito usando la lista dell invito', async () => {
        const wrapper = mount(ProductListIndex);
        const button = (label) => wrapper.findAll('button').find((b) => b.text() === label);

        await button('Accetta').trigger('click');
        expect(inertiaRouter.post).toHaveBeenLastCalledWith('/lists/5/accept', {}, expect.any(Object));

        await button('Rifiuta').trigger('click');
        expect(inertiaRouter.post).toHaveBeenLastCalledWith('/lists/5/decline', {}, expect.any(Object));
    });

    it('crea una lista e mostra la notifica di successo', async () => {
        inertiaRouter.post.mockImplementation((url, payload, options) => {
            options.onSuccess?.();
        });

        const wrapper = mount(ProductListIndex);

        await wrapper.get('input[placeholder="Nuova lista..."]').setValue('Spesa settimanale');
        await wrapper.get('button.btn.btn-primary').trigger('click');

        expect(inertiaRouter.post).toHaveBeenCalledWith(
            '/lists',
            { name: 'Spesa settimanale' },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        );
        expect(wrapper.text()).toContain('Lista creata!');
        expect(wrapper.get('input[placeholder="Nuova lista..."]').element.value).toBe('');
    });

    it('apre la modale inline pre-compilata per rinominare la lista', async () => {
        inertiaRouter.put.mockImplementation((url, payload, options) => {
            options.onSuccess?.();
        });

        const wrapper = mount(ProductListIndex);
        const renameBtn = wrapper.findAll('button').find((b) => b.text() === 'Rinomina');
        await renameBtn.trigger('click');

        const input = wrapper.get('input[placeholder="Nuovo nome lista..."]');
        expect(input.element.value).toBe('Dispensa');

        await input.setValue('Dispensa Nuova');
        await wrapper.get('form').trigger('submit.prevent');

        expect(inertiaRouter.put).toHaveBeenCalledWith(
            '/lists/1',
            { name: 'Dispensa Nuova' },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        );
        expect(wrapper.text()).toContain('Lista rinominata!');
    });

    it('apre la modale di conferma inline per eliminare la lista', async () => {
        inertiaRouter.delete.mockImplementation((url, options) => {
            options.onSuccess?.();
        });

        const wrapper = mount(ProductListIndex);
        const deleteBtn = wrapper.findAll('button').find((b) => b.text() === 'Elimina');
        await deleteBtn.trigger('click');

        expect(wrapper.text()).toContain('Sei sicuro di voler eliminare la lista');
        await wrapper.get('[data-test="confirm-accept"]').trigger('click');

        expect(inertiaRouter.delete).toHaveBeenCalledWith(
            '/lists/1',
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        );
        expect(wrapper.text()).toContain('Lista eliminata!');
    });

    it('non usa window.prompt o window.confirm nel sorgente', () => {
        expect(indexSource).not.toMatch(/\b(prompt|confirm)\s*\(/);
    });
});