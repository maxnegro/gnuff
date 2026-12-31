import { mount, flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AppToast from '@/Components/AppToast.vue';
import { useToast } from '@/composables/useToast';

describe('AppToast', () => {
    beforeEach(() => {
        // Reset the shared toast state between tests
        const { clear } = useToast();
        clear();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('non è visibile quando non ci sono messaggi', () => {
        const wrapper = mount(AppToast);
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('mostra il messaggio di successo con la classe corretta', async () => {
        const wrapper = mount(AppToast);
        const { show } = useToast();

        show('Lista creata!', 'success');
        await wrapper.vm.$nextTick();

        const toast = wrapper.find('[role="status"]');
        expect(toast.exists()).toBe(true);
        expect(toast.text()).toBe('Lista creata!');
        expect(toast.classes()).toContain('app-toast--success');
    });

    it('mostra il messaggio di errore con la classe corretta', async () => {
        const wrapper = mount(AppToast);
        const { show } = useToast();

        show('Errore nella creazione', 'error');
        await wrapper.vm.$nextTick();

        const toast = wrapper.find('[role="status"]');
        expect(toast.exists()).toBe(true);
        expect(toast.text()).toBe('Errore nella creazione');
        expect(toast.classes()).toContain('app-toast--error');
    });

    it('scompare automaticamente dopo 2500 ms', async () => {
        const wrapper = mount(AppToast);
        const { show } = useToast();

        show('Salvato!', 'success');
        await wrapper.vm.$nextTick();
        expect(wrapper.find('[role="status"]').exists()).toBe(true);

        vi.advanceTimersByTime(2500);
        await wrapper.vm.$nextTick();
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('ha aria-live per accessibilità screen reader', async () => {
        const wrapper = mount(AppToast);
        const { show } = useToast();

        show('Messaggio accessibile', 'success');
        await wrapper.vm.$nextTick();

        expect(wrapper.find('[aria-live="polite"]').exists()).toBe(true);
    });

    it('esegue l azione una sola volta e chiude il messaggio', async () => {
        const wrapper = mount(AppToast);
        const handler = vi.fn();

        useToast().show('Valutazione rimossa', 'success', { action: { label: 'Annulla', handler } });
        await wrapper.vm.$nextTick();
        vi.advanceTimersByTime(5000);
        await wrapper.get('[data-test="toast-action"]').trigger('click');

        expect(handler).toHaveBeenCalledOnce();
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('non mostra l azione di un messaggio precedente', async () => {
        const wrapper = mount(AppToast);
        const { show } = useToast();

        show('Valutazione rimossa', 'success', { action: { label: 'Annulla', handler: vi.fn() } });
        show('Lista creata!');
        await wrapper.vm.$nextTick();

        expect(wrapper.find('[data-test="toast-action"]').exists()).toBe(false);
    });
});
