import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import GuestLayout from '@/Layouts/GuestLayout.vue';
import { useToast } from '@/composables/useToast';
import { inertiaRouter, resetTestState, setPageProps } from '@/__tests__/setup.js';

describe('layout principali', () => {
    beforeEach(() => {
        resetTestState();
    });

    it('renderizza la navigazione autenticata e la lista attiva', () => {
        const wrapper = mount(AuthenticatedLayout, {
            slots: {
                default: '<div>Contenuto pagina</div>',
                header: '<h1>Header pagina</h1>',
            },
            global: {
                mocks: {
                    $page: {
                        props: {
                            auth: {
                                user: {
                                    name: 'Test User',
                                    email: 'test@example.com',
                                },
                            },
                        },
                    },
                },
            },
        });

        expect(wrapper.text()).toContain('Dashboard');
        expect(wrapper.text()).toContain('Lista attiva:');
        expect(wrapper.text()).toContain('Header pagina');
        expect(wrapper.text()).toContain('Contenuto pagina');
    });

    it('renderizza la bottom nav mobile (sm:hidden) con i 4 link e padding su main', () => {
        const wrapper = mount(AuthenticatedLayout, {
            slots: { default: '<div>Contenuto</div>' },
        });

        const bottomNav = wrapper.get('[data-test="bottom-nav"]');
        expect(bottomNav.classes()).toContain('app-bottom-nav');

        const links = bottomNav.findAll('a');
        expect(links).toHaveLength(4);
        expect(links.map((l) => l.text())).toEqual([
            '🏠Dashboard',
            '📷Scanner',
            '📦Prodotti',
            '📋Liste',
        ]);
        expect(links.map((l) => l.attributes('href'))).toEqual([
            '/dashboard',
            '/scanner',
            '/product.list',
            '/lists.index',
        ]);

        const main = wrapper.get('main');
        expect(main.classes()).toContain('pb-20');
        expect(main.classes()).toContain('sm:pb-0');
    });

    it('apre il bottom sheet mobile per cambiare la lista attiva dal pill', async () => {
        setPageProps({
            owned: [
                { id: 1, name: 'Lista personale', owner_id: 10 },
                { id: 2, name: 'Casa', owner_id: 10 },
            ],
            active_list: { id: 1, name: 'Lista personale' },
        });

        const wrapper = mount(AuthenticatedLayout, {
            slots: { default: '<div>Contenuto</div>' },
        });

        const pill = wrapper.get('[data-test="mobile-list-pill"]');
        expect(pill.text()).toContain('Lista personale');

        await pill.trigger('click');

        const sheet = wrapper.get('[data-test="mobile-list-sheet"]');
        const casaBtn = sheet.findAll('button').find((b) => b.text().includes('Casa'));
        await casaBtn.trigger('click');

        expect(inertiaRouter.post).toHaveBeenCalledWith(
            '/lists/2/active',
            {},
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it('chiude il messaggio con Annulla quando cambia la lista attiva', async () => {
        const wrapper = mount(AuthenticatedLayout);
        useToast().show('Valutazione rimossa', 'success', { action: { label: 'Annulla', handler: () => {} } });
        await wrapper.vm.$nextTick();
        expect(wrapper.get('[role="status"]').text()).toContain('Valutazione rimossa');

        await wrapper.get('select').trigger('change');

        expect(useToast().message.value).toBeNull();
    });

    it('segnala gli inviti in attesa nella navigazione', () => {
        setPageProps({ pending_invitations_count: 2 });

        const wrapper = mount(AuthenticatedLayout);

        expect(wrapper.findAll('[data-test="invitations-badge"]')).toHaveLength(1);
        expect(wrapper.get('[data-test="invitations-badge"]').text()).toBe('2');
    });

    it('renderizza il contenitore guest con lo slot centrale', () => {
        const wrapper = mount(GuestLayout, {
            slots: {
                default: '<form>Login form</form>',
            },
        });

        expect(wrapper.find('main').exists()).toBe(false);
        expect(wrapper.text()).toContain('Login form');
        expect(wrapper.find('img[alt="Logo"]').exists()).toBe(true);
    });
});