import { decode } from '@sythos/js_barcode_universal';

const DECODE_OPTIONS = {
    formats: ['ean13', 'ean8', 'upca'],
    // Legge anche i codici capovolti
    tryHarder: true,
};

self.onmessage = ({ data: { image, thorough } }) => {
    const hit = decode(image, {
        ...DECODE_OPTIONS,
        // Il profilo camera legge anche i codici in ombra, ma sulle immagini senza codice è molto più lento.
        // Senza, la soglia predefinita ('auto') perde i codici leggermente sfocati o inclinati
        ...(thorough ? { profile: 'camera' } : { binarizer: 'global' }),
    })[0];

    self.postMessage(hit ? { format: hit.format, text: hit.text } : null);
};
