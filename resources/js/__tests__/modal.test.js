import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Modal from '@/Components/Modal.vue';

describe('Modal', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        document.body.style.overflow = '';
    });

    it('usa le classi del design system senza colori hardcoded', () => {
        const wrapper = mount(Modal, {
            props: { show: true },
            slots: { default: '<p>Contenuto modale</p>' },
        });

        expect(wrapper.find('.app-modal-overlay').exists()).toBe(true);
        expect(wrapper.find('.app-modal-backdrop').exists()).toBe(true);
        expect(wrapper.find('.app-modal-content').exists()).toBe(true);
        expect(wrapper.html()).not.toContain('bg-white');
        expect(wrapper.html()).not.toContain('bg-gray-500');
        expect(wrapper.text()).toContain('Contenuto modale');
    });

    it('apre e chiude lo slot in base alla prop show', async () => {
        const wrapper = mount(Modal, {
            props: { show: false },
            slots: { default: '<p>Contenuto modale</p>' },
        });

        expect(wrapper.text()).not.toContain('Contenuto modale');

        await wrapper.setProps({ show: true });
        expect(wrapper.text()).toContain('Contenuto modale');
        expect(document.body.style.overflow).toBe('hidden');

        await wrapper.setProps({ show: false });
        expect(document.body.style.overflow).toBe('');
        vi.advanceTimersByTime(200);
        await wrapper.vm.$nextTick();
        expect(wrapper.text()).not.toContain('Contenuto modale');
    });

    it('emette close al click sul backdrop e su Escape quando closeable è true', async () => {
        const wrapper = mount(Modal, {
            props: { show: true, closeable: true },
            slots: { default: '<p>Contenuto</p>' },
        });

        await wrapper.find('.app-modal-backdrop').trigger('click');
        expect(wrapper.emitted('close')).toHaveLength(1);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(wrapper.emitted('close')).toHaveLength(2);
    });

    it('non emette close quando closeable è false', async () => {
        const wrapper = mount(Modal, {
            props: { show: true, closeable: false },
            slots: { default: '<p>Contenuto</p>' },
        });

        await wrapper.find('.app-modal-backdrop').trigger('click');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(wrapper.emitted('close')).toBeUndefined();
    });
});
