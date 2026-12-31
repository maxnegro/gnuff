import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import AppIcon from '@/Components/AppIcon.vue';

const sources = import.meta.glob('../**/*.vue', { query: '?raw', import: 'default', eager: true });
const usedNames = new Set(
    Object.values(sources).flatMap((source) => [...source.matchAll(/<AppIcon[^>]*?\sname="([^"]+)"/g)].map((match) => match[1])),
);

it.each([...usedNames])('esiste un tracciato per l icona %s', (name) => {
    expect(mount(AppIcon, { props: { name } }).get('path').attributes('d')).toBeTruthy();
});
