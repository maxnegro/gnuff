/**
 * "12 dicembre", con l'anno solo se non è quello in corso.
 */
export function formatDate(value) {
    const date = new Date(value);
    const isThisYear = date.getFullYear() === new Date().getFullYear();

    return date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: isThisYear ? undefined : 'numeric' });
}
