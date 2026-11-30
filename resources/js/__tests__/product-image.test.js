import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ProductImage from '@/Components/ProductImage.vue';

describe('ProductImage', () => {
    it('mostra lo skeleton loader finché l’immagine non è caricata', async () => {
        const wrapper = mount(ProductImage, {
            props: {
                src: 'https://example.test/pasta.jpg',
                alt: 'Pasta',
            },
        });

        expect(wrapper.find('.skeleton-loader').exists()).toBe(true);
        const img = wrapper.get('img');
        expect(img.classes()).toContain('opacity-0');

        await img.trigger('load');

        expect(wrapper.find('.skeleton-loader').exists()).toBe(false);
        expect(img.classes()).toContain('opacity-100');
    });

    it('usa il placeholder in caso di errore di caricamento', async () => {
        const wrapper = mount(ProductImage, {
            props: {
                src: 'https://example.test/broken.jpg',
                placeholder: '/img/gnuff-placeholder-192.png',
                alt: 'Prodotto',
            },
        });

        const img = wrapper.get('img');
        await img.trigger('error');

        expect(img.attributes('src')).toBe('/img/gnuff-placeholder-192.png');
    });
});
