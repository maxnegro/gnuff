// Valori degli enum BarcodeFormat e DecodeHintType di @zxing/library, che non è
// una dipendenza diretta. Il test barcode-reader.test.js ne verifica la corrispondenza.
export const EAN_8 = 6;
export const EAN_13 = 7;
export const UPC_A = 14;
const HINT_POSSIBLE_FORMATS = 2;
const HINT_TRY_HARDER = 3;

export const SUPPORTED_FORMATS = [EAN_8, EAN_13, UPC_A];

/**
 * Limita StreamBarcodeReader ai codici dei prodotti e lo rende più tollerante
 * a inclinazione, sfocatura e ombre. Il componente non espone questi parametri come prop.
 *
 * La rotazione prevista da TRY_HARDER va disattivata: nei flussi video ZXing inverte i
 * colori a fotogrammi alterni con un contatore globale, che la rotazione fa avanzare una
 * seconda volta. Il lettore finirebbe per analizzare solo fotogrammi invertiti.
 */
export function configureBarcodeReader(streamReader) {
    const codeReader = streamReader?.codeReader;
    if (!codeReader) {
        return;
    }

    codeReader.reader.setHints(new Map([
        [HINT_POSSIBLE_FORMATS, SUPPORTED_FORMATS],
        [HINT_TRY_HARDER, true],
    ]));
    codeReader.decodeBitmap = (bitmap) => {
        bitmap.isRotateSupported = () => false;

        return codeReader.reader.decodeWithState(bitmap);
    };
}
