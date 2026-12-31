import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import GuestLayout from '@/Layouts/GuestLayout.vue';
import { inertiaRouter, resetTestState, setPageProps } from '@/__tests__/setup.js';

describe('layout principali', () => {
    beforeEach(() => {
        resetTestState();
    });

    it('renderizza la navigazione autenticata e la lista attiva', () => {
        setPageProps({
            owned: [{ id: 1, name: 'Casa', owner_id: 10 }],
            active_list: { id: 1, name: 'Casa' },
        });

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
            'Dashboard',
            'Scanner',
            'Prodotti',
            'Liste',
        ]);
        expect(links.map((l) => l.get('[data-icon]').attributes('data-icon'))).toEqual(['home', 'scan', 'box', 'list']);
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

    it('cambia la lista attiva dal menu nella barra in alto', async () => {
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

        const pill = wrapper.get('[data-test="list-pill"]');
        expect(pill.text()).toContain('Lista personale');

        await pill.trigger('click');

        const menu = wrapper.get('[data-test="list-menu"]');
        const [current, casa] = menu.findAll('button');
        expect(menu.isVisible()).toBe(true);
        expect(current.attributes('aria-current')).toBe('true');

        await current.trigger('click');
        expect(inertiaRouter.post).not.toHaveBeenCalled();

        await casa.trigger('click');

        expect(inertiaRouter.post).toHaveBeenCalledWith(
            '/lists/2/active',
            {},
            expect.objectContaining({ preserveScroll: true }),
        );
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