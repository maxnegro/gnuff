import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encode, toImageData } from '@sythos/js_barcode_universal';
import SythosBarcodeReader from '@/Components/SythosBarcodeReader.vue';
import '@/utils/barcodeDecoder.worker';

// In jsdom self è window: il gestore del worker vero si raccoglie qui e risponde subito
const decodeInWorker = self.onmessage;
self.onmessage = null;

class WorkerStub {
    static instances = [];

    terminate = vi.fn();

    constructor() {
        WorkerStub.instances.push(this);
    }

    postMessage(message) {
        const reply = vi.spyOn(self, 'postMessage').mockImplementation((data) => this.onmessage({ data }));
        decodeInWorker({ data: message });
        reply.mockRestore();
    }
}

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SythosBarcodeReader', () => {
    const getUserMedia = vi.fn();
    const track = { stop: vi.fn(), applyConstraints: vi.fn(() => Promise.resolve()) };

    beforeEach(() => {
        WorkerStub.instances = [];
        vi.stubGlobal('Worker', WorkerStub);
        URL.createObjectURL = vi.fn(() => 'blob:worker');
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
        vi.unstubAllGlobals();
    });

    it('legge un EAN-13 dal fotogramma e spegne la fotocamera allo smontaggio', async () => {
        const frame = toImageData(encode('8002885005110', { format: 'ean13' }), { scale: 4, margin: 12 });
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0]).toEqual(['8002885005110']);
        wrapper.unmount();
        expect(track.stop).toHaveBeenCalledOnce();
        expect(WorkerStub.instances[0].terminate).toHaveBeenCalledOnce();
    });

    it('ignora un codice letto in un solo fotogramma', async () => {
        vi.useFakeTimers();
        const frameOf = (code) => toImageData(encode(code, { format: 'ean13' }), { scale: 4, margin: 12 });
        const confirmed = frameOf('8002885005110');
        const getImageData = vi.fn(() => confirmed).mockReturnValueOnce(frameOf('4006381333931'));
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            getImageData,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersToNextTimerAsync();
        expect(getImageData).toHaveBeenCalledTimes(2);
        expect(wrapper.emitted('result')).toBeUndefined();

        await vi.advanceTimersToNextTimerAsync();
        expect(getImageData).toHaveBeenCalledTimes(3);
        expect(wrapper.emitted('result')).toEqual([['8002885005110']]);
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
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0][0]).toBe('8002885005110');
        wrapper.unmount();
    });

    it('legge un codice verticale', async () => {
        const upright = toImageData(encode('8002885005110', { format: 'ean13' }), { scale: 4, margin: 12 });
        const frame = { width: upright.height, height: upright.width, data: new Uint8ClampedArray(upright.data.length) };
        for (let y = 0; y < upright.height; y++) {
            for (let x = 0; x < upright.width; x++) {
                const source = 4 * (y * upright.width + x);
                const target = 4 * (x * frame.width + (frame.width - 1 - y));
                frame.data.set(upright.data.subarray(source, source + 4), target);
            }
        }
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0][0]).toBe('8002885005110');
        wrapper.unmount();
    });

    it('legge un codice in ombra', async () => {
        const frame = toImageData(encode('8002885005110', { format: 'ean13' }), { scale: 4, margin: 12 });
        for (let y = 0; y < frame.height; y++) {
            for (let x = 0; x < frame.width; x++) {
                const pixel = 4 * (y * frame.width + x);
                const light = 1 - (0.85 * x) / frame.width;
                for (let channel = 0; channel < 3; channel++) {
                    frame.data[pixel + channel] = (30 + frame.data[pixel + channel] * 0.8) * light;
                }
            }
        }
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            getImageData: () => frame,
        });

        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(wrapper.emitted('result')).toBeTruthy());

        expect(wrapper.emitted('result')[0][0]).toBe('8002885005110');
        wrapper.unmount();
    });

    it('segnala l\'errore se il worker non parte', async () => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage: vi.fn(),
            getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
        });
        const wrapper = mount(SythosBarcodeReader);
        await vi.waitFor(() => expect(WorkerStub.instances).toHaveLength(1));

        WorkerStub.instances[0].onerror(new Event('error'));

        expect(wrapper.emitted('error')).toHaveLength(1);
        wrapper.unmount();
    });

    it('segnala l\'errore se la fotocamera è negata', async () => {
        const denied = Object.assign(new Error('denied'), { name: 'NotAllowedError' });
        getUserMedia.mockRejectedValue(denied);

        const wrapper = mount(SythosBarcodeReader);
        await flushPromises();

        expect(wrapper.emitted('error')).toEqual([[denied]]);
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
