import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import NavLink from '@/Components/NavLink.vue';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink.vue';

describe('NavLink', () => {
    it('applica solo la classe base quando non è attivo', () => {
        const wrapper = mount(NavLink, {
            props: { href: '/dashboard', active: false },
            slots: { default: 'Dashboard' },
        });

        expect(wrapper.attributes('href')).toBe('/dashboard');
        expect(wrapper.text()).toBe('Dashboard');
        expect(wrapper.classes()).toContain('app-nav-link');
        expect(wrapper.classes()).not.toContain('app-nav-link--active');
        expect(wrapper.classes().join(' ')).not.toMatch(/indigo-|emerald-/);
    });

    it('applica la classe attiva del design system quando active è true', () => {
        const wrapper = mount(NavLink, {
            props: { href: '/scanner', active: true },
            slots: { default: 'Scanner' },
        });

        expect(wrapper.classes()).toContain('app-nav-link');
        expect(wrapper.classes()).toContain('app-nav-link--active');
        expect(wrapper.classes().join(' ')).not.toMatch(/indigo-|emerald-/);
    });
});

describe('ResponsiveNavLink', () => {
    it('applica solo la classe mobile base quando non è attivo', () => {
        const wrapper = mount(ResponsiveNavLink, {
            props: { href: '/products', active: false },
            slots: { default: 'Prodotti' },
        });

        expect(wrapper.attributes('href')).toBe('/products');
        expect(wrapper.text()).toBe('Prodotti');
        expect(wrapper.classes()).toContain('app-nav-link-mobile');
        expect(wrapper.classes()).not.toContain('app-nav-link-mobile--active');
        expect(wrapper.classes().join(' ')).not.toMatch(/indigo-|emerald-/);
    });

    it('applica la classe mobile attiva del design system quando active è true', () => {
        const wrapper = mount(ResponsiveNavLink, {
            props: { href: '/lists', active: true },
            slots: { default: 'Liste' },
        });

        expect(wrapper.classes()).toContain('app-nav-link-mobile');
        expect(wrapper.classes()).toContain('app-nav-link-mobile--active');
        expect(wrapper.classes().join(' ')).not.toMatch(/indigo-|emerald-/);
    });
});
