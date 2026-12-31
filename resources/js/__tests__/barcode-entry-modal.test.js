import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import BarcodeEntryModal from '@/Components/BarcodeEntryModal.vue';

async function openModal(initialValue) {
    const wrapper = mount(BarcodeEntryModal, { props: { show: false, initialValue } });
    await wrapper.setProps({ show: true });

    return wrapper;
}

describe('BarcodeEntryModal', () => {
    it('conferma da solo un EAN-13 completo', async () => {
        const wrapper = await openModal();
        const input = wrapper.get('[data-test="barcode-input"]');

        await input.setValue('400638133393');
        expect(wrapper.emitted('confirm')).toBeUndefined();

        await input.setValue('4006381333931');
        expect(wrapper.emitted('confirm')).toEqual([['4006381333931']]);
    });

    it('conferma con il pulsante gli altri codici', async () => {
        const wrapper = await openModal();

        await wrapper.get('[data-test="barcode-input"]').setValue(' 80012345 ');
        await wrapper.get('form').trigger('submit');

        expect(wrapper.emitted('confirm')).toEqual([['80012345']]);
    });

    it('ripropone il codice da correggere senza confermarlo', async () => {
        const wrapper = await openModal('4006381333931');

        expect(wrapper.get('[data-test="barcode-input"]').element.value).toBe('4006381333931');
        expect(wrapper.emitted('confirm')).toBeUndefined();
    });
});
