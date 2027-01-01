import { decode } from '@sythos/js_barcode_universal';

const DECODE_OPTIONS = {
    formats: ['ean13', 'ean8', 'upca'],
    // Legge anche i codici capovolti
    tryHarder: true,
    // Legge anche i codici verticali o in ombra
    profile: 'camera',
};

self.onmessage = ({ data: image }) => {
    self.postMessage(decode(image, DECODE_OPTIONS)[0]?.text ?? null);
};
