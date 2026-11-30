import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import RatingSelectForm from '@/Components/RatingSelectForm.vue';

const ratingOptions = [
    { value: 'gnuf', emoji: '😋', label: 'Gnuf' },
    { value: 'ok', emoji: '😊', label: 'Ok' },
    { value: 'meh', emoji: '😐', label: 'Meh' },
    { value: 'bleah', emoji: '🤮', label: 'Bleah' },
];

describe('RatingSelectForm', () => {
    it('renderizza una griglia radiogroup con tutti i tasti emoji', () => {
        const wrapper = mount(RatingSelectForm, {
            props: {
                name: 'Yogurt',
                rating: '',
                loading: false,
                ratingOptions,
            },
        });

        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true);
        const radios = wrapper.findAll('[role="radio"]');
        expect(radios).toHaveLength(4);
        expect(wrapper.text()).toContain('😋');
        expect(wrapper.text()).toContain('Gnuf');
    });

    it('evidenzia il tasto attivo con app-rating-btn--active e aria-checked', () => {
        const wrapper = mount(RatingSelectForm, {
            props: {
                name: 'Yogurt',
                rating: 'ok',
                loading: false,
                ratingOptions,
            },
        });

        const okBtn = wrapper.get('[role="radio"][data-value="ok"]');
        const gnufBtn = wrapper.get('[role="radio"][data-value="gnuf"]');

        expect(okBtn.attributes('aria-checked')).toBe('true');
        expect(okBtn.classes()).toContain('app-rating-btn--active');
        expect(gnufBtn.attributes('aria-checked')).toBe('false');
        expect(gnufBtn.classes()).not.toContain('app-rating-btn--active');
    });

    it('aggiorna il rating al click o con tastiera Space/Enter', async () => {
        const wrapper = mount(RatingSelectForm, {
            props: {
                name: 'Yogurt',
                rating: '',
                loading: false,
                ratingOptions,
            },
        });

        await wrapper.get('[role="radio"][data-value="gnuf"]').trigger('click');
        await wrapper.get('[role="radio"][data-value="meh"]').trigger('keydown', { key: ' ' });
        await wrapper.get('[role="radio"][data-value="bleah"]').trigger('keydown', { key: 'Enter' });

        expect(wrapper.emitted('update:rating')).toEqual([
            ['gnuf'],
            ['meh'],
            ['bleah'],
        ]);
    });

    it('disabilita il submit se nessuna valutazione è selezionata', () => {
        const wrapper = mount(RatingSelectForm, {
            props: {
                name: 'Yogurt',
                rating: '',
                loading: false,
                ratingOptions,
            },
        });

        expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
    });
});
