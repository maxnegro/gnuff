/**
 * Dice se il codice è un EAN-13 completo: 13 cifre, di cui l'ultima di controllo.
 */
export function isValidEan13(code) {
    if (!/^\d{13}$/.test(code)) {
        return false;
    }

    const digits = [...code].map(Number);
    const checkDigit = digits.pop();
    const sum = digits.reduce((total, digit, index) => total + digit * (index % 2 ? 3 : 1), 0);

    return (10 - (sum % 10)) % 10 === checkDigit;
}

/**
 * Dice se il testo può essere un codice a barre intero, anche di altri formati: da 8 a 14 cifre.
 */
export function isBarcodeLike(text) {
    return /^\d{8,14}$/.test(text);
}
