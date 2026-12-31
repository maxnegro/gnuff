import { BarcodeFormat, BrowserMultiFormatReader, DecodeHintType } from '@zxing/library';
import { describe, expect, it, vi } from 'vitest';
import { configureBarcodeReader, SUPPORTED_FORMATS } from '@/utils/barcodeReader';

describe('configureBarcodeReader', () => {
    it('imposta sul lettore ZXing i soli formati prodotto e TRY_HARDER', () => {
        const codeReader = new BrowserMultiFormatReader();

        configureBarcodeReader({ codeReader });

        const { hints } = codeReader.reader;
        expect(SUPPORTED_FORMATS).toEqual([BarcodeFormat.EAN_8, BarcodeFormat.EAN_13, BarcodeFormat.UPC_A]);
        expect(hints.get(DecodeHintType.POSSIBLE_FORMATS)).toEqual(SUPPORTED_FORMATS);
        expect(hints.get(DecodeHintType.TRY_HARDER)).toBe(true);
    });

    it('non ruota i fotogrammi, per non bloccare ZXing sui soli colori invertiti', () => {
        const codeReader = new BrowserMultiFormatReader();
        configureBarcodeReader({ codeReader });
        const row = { getSize: () => 10, reverse: () => {} };
        const bitmap = {
            getWidth: () => 10,
            getHeight: () => 10,
            getBlackRow: () => row,
            isRotateSupported: () => true,
            rotateCounterClockwise: vi.fn(() => bitmap),
        };

        expect(() => codeReader.decodeBitmap(bitmap)).toThrow();
        expect(bitmap.rotateCounterClockwise).not.toHaveBeenCalled();
    });

    it('ignora un componente non ancora montato', () => {
        expect(() => configureBarcodeReader(null)).not.toThrow();
    });
});
