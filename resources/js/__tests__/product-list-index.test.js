import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProductListIndex from '@/Pages/ProductList/Index.vue';
import { useToast } from '@/composables/useToast';
import { inertiaRouter, resetTestState, setPageProps } from '@/__tests__/setup.js';
import indexSource from '@/Pages/ProductList/Index.vue?raw';

describe('ProductList/Index', () => {
    beforeEach(() => {
        resetTestState();
        useToast().clear();
        setPageProps({
            user: { id: 10, name: 'Mario' },
            auth: { user: { id: 10, name: 'Mario', email: 'mario@example.com' } },
            owned: [
                {
                    id: 1,
                    name: 'Dispensa',
                    owner_id: 10,
                    users: [{ id: 10, name: 'Mario' }],
                    products_count: 3,
                },
            ],
            shared: [
                {
                    id: 1,
                    name: 'Dispensa',
                    owner_id: 10,
                    users: [{ id: 10, name: 'Mario' }],
                    products_count: 3,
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
        expect(wrapper.findAll('[data-test="product-count"]').map((count) => count.text())).toEqual(['3 prodotti valutati']);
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

    it('permette al proprietario di rimuovere membri e ritirare inviti', async () => {
        setPageProps({
            user: { id: 10, name: 'Mario' },
            owned: [{
                id: 1,
                name: 'Dispensa',
                owner_id: 10,
                users: [{ id: 10, name: 'Mario' }, { id: 11, name: 'Giulia' }],
                invited_users: [{ id: 12, email: 'luca@example.com' }],
            }],
        });
        const wrapper = mount(ProductListIndex);

        await wrapper.get('[data-test="withdraw-invitation"]').trigger('click');
        expect(inertiaRouter.delete).toHaveBeenLastCalledWith('/lists/1/invitations/12', expect.any(Object));

        expect(wrapper.findAll('[data-test="remove-member"]')).toHaveLength(1);
        await wrapper.get('[data-test="remove-member"]').trigger('click');
        expect(inertiaRouter.delete).toHaveBeenCalledTimes(1);
        await wrapper.findAll('button').find((b) => b.text() === 'Rimuovi').trigger('click');
        expect(inertiaRouter.delete).toHaveBeenLastCalledWith('/lists/1/members/11', expect.any(Object));
    });

    it('permette a un membro solo di uscire dalla lista', async () => {
        setPageProps({
            user: { id: 11, name: 'Giulia' },
            owned: [],
            shared: [{ id: 1, name: 'Dispensa', owner_id: 10, users: [{ id: 10, name: 'Mario' }, { id: 11, name: 'Giulia' }] }],
        });
        const wrapper = mount(ProductListIndex);
        const button = (label) => wrapper.findAll('button').find((b) => b.text() === label);

        expect(wrapper.find('[data-test="remove-member"]').exists()).toBe(false);
        await button('Esci dalla lista').trigger('click');
        await button('Esci').trigger('click');
        expect(inertiaRouter.delete).toHaveBeenLastCalledWith('/lists/1/members/11', expect.any(Object));
    });

    it('crea una lista e mostra la notifica di successo', async () => {
        inertiaRouter.post.mockImplementation((url, payload, options) => {
            options.onSuccess?.();
        });

        const wrapper = mount(ProductListIndex);

        await wrapper.get('input[placeholder="Nuova lista..."]').setValue('Spesa settimanale');
        await wrapper.get('button.app-button-primary').trigger('click');

        expect(inertiaRouter.post).toHaveBeenCalledWith(
            '/lists',
            { name: 'Spesa settimanale' },
            expect.objectContaining({ onSuccess: expect.any(Function) }),
        );
        expect(useToast().message.value).toBe('Lista creata!');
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
        expect(useToast().message.value).toBe('Lista rinominata!');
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
        expect(useToast().message.value).toBe('Lista eliminata!');
    });

    it('non usa window.prompt o window.confirm nel sorgente', () => {
        expect(indexSource).not.toMatch(/\b(prompt|confirm)\s*\(/);
    });
});