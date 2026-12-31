import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encode, toImageData } from '@sythos/js_barcode_universal';
import SythosBarcodeReader from '@/Components/SythosBarcodeReader.vue';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SythosBarcodeReader', () => {
    const getUserMedia = vi.fn();
    const track = { stop: vi.fn(), applyConstraints: vi.fn(() => Promise.resolve()) };

    beforeEach(() => {
        track.stop.mockReset();
        getUserMedia.mockReset();
        getUserMedia.mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] });
        Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
        vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(1280);
        vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(720);
    });

    afterEach(() => vi.restoreAllMocks());

    it('legge un EAN-13 dal fotogramma e spegne la fotocamera allo smontaggio', async () => {
        const frame = toImageData(encode('8002885005110', { format: 'ean13' }), { scale: 4, margin: 12 });
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0]).toEqual([{ format: 7, text: '8002885005110' }]);
        wrapper.unmount();
        expect(track.stop).toHaveBeenCalledOnce();
    });

    it('spegne la fotocamera se viene smontato prima della risposta al permesso', async () => {
        let grant;
        getUserMedia.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
        const wrapper = mount(SythosBarcodeReader);
        wrapper.unmount();

        grant({ getTracks: () => [track], getVideoTracks: () => [track] });
        await flushPromises();

        expect(track.stop).toHaveBeenCalledOnce();
    });
});
