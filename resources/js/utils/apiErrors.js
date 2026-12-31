/**
 * Messaggio da mostrare per una richiesta fallita: quello del server, se c'è.
 */
export function apiErrorMessage(error, fallback) {
    return error?.response?.data?.message || error?.response?.data?.error || fallback;
}

/**
 * Messaggio per la ricerca di un prodotto fallita.
 */
export function lookupErrorMessage(error) {
    const { code, details } = error?.response?.data ?? {};
    const reason = details?.error_code || code;

    if (['OFF_RATE_LIMITED', 'OFF_CIRCUIT_OPEN', 'OFF_UNAVAILABLE'].includes(reason)) {
        return details?.retry_after
            ? `OpenFoodFacts è temporaneamente sovraccarico. Riprova tra circa ${details.retry_after} secondi.`
            : 'OpenFoodFacts è temporaneamente sovraccarico. Riprova più tardi.';
    }

    if (error?.response?.status === 429) {
        return 'Troppe ricerche in poco tempo. Aspetta un momento e riprova.';
    }

    return error?.response
        ? 'Non sono riuscito a cercare il prodotto.'
        : 'La connessione fa i capricci. Il codice però l\'ho tenuto da parte.';
}
