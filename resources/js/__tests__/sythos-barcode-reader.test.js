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

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('legge un EAN-13 dal fotogramma e spegne la fotocamera allo smontaggio', async () => {
        const frame = toImageData(encode('8002885005110', { format: 'ean13' }), { scale: 4, margin: 12 });
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            setTransform: vi.fn(),
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0]).toEqual([{ format: 7, text: '8002885005110' }]);
        wrapper.unmount();
        expect(track.stop).toHaveBeenCalledOnce();
    });

    it('ignora un codice letto in un solo fotogramma', async () => {
        vi.useFakeTimers();
        const frameOf = (code) => toImageData(encode(code, { format: 'ean13' }), { scale: 4, margin: 12 });
        const confirmed = frameOf('8002885005110');
        const getImageData = vi.fn(() => confirmed).mockReturnValueOnce(frameOf('4006381333931'));
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            setTransform: vi.fn(),
            getImageData,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersToNextTimerAsync();
        expect(getImageData).toHaveBeenCalledTimes(2);
        expect(wrapper.emitted('result')).toBeUndefined();

        await vi.advanceTimersToNextTimerAsync();
        expect(getImageData).toHaveBeenCalledTimes(3);
        expect(wrapper.emitted('result')).toEqual([[{ format: 7, text: '8002885005110' }]]);
        wrapper.unmount();
    });

    it('legge un codice con lo sfondo scuro ai bordi dell\'immagine', async () => {
        const frame = toImageData(encode('8002885005110', { format: 'ean13' }), { scale: 4, margin: 12 });
        for (let y = 0; y < frame.height; y++) {
            for (const x of [0, 1, 2, frame.width - 3, frame.width - 2, frame.width - 1]) {
                frame.data.fill(0, 4 * (y * frame.width + x), 4 * (y * frame.width + x) + 3);
            }
        }
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            setTransform: vi.fn(),
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0][0].text).toBe('8002885005110');
        wrapper.unmount();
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
