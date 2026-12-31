import { describe, expect, it } from 'vitest';
import { isValidEan13 } from '@/utils/ean';

describe('isValidEan13', () => {
    it.each(['4006381333931', '5901234123457', '8076800195057'])('accetta %s', (code) => {
        expect(isValidEan13(code)).toBe(true);
    });

    it.each([
        ['cifra di controllo errata', '4006381333932'],
        ['codice incompleto', '400638133393'],
        ['troppe cifre', '40063813339310'],
        ['caratteri non numerici', '400638133393A'],
        ['vuoto', ''],
    ])('rifiuta: %s', (_, code) => {
        expect(isValidEan13(code)).toBe(false);
    });
});
