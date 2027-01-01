/**
 * I quattro voti, con i testi mostrati nella schermata del risultato.
 * `text` dà del "tu" e resta vero anche se ha votato un'altra persona della lista.
 */
export const RATINGS = [
    {
        value: 'gnuf',
        emoji: '😋',
        label: 'Gnuff',
        title: 'Gnuff!',
        text: 'Piaciuto un sacco. Nel carrello, di corsa!',
    },
    {
        value: 'ok',
        emoji: '😊',
        label: 'Ok',
        title: 'Ok…',
        text: 'Piaciuto, ma senza fuochi d\'artificio. Si può riprendere.',
    },
    {
        value: 'meh',
        emoji: '😐',
        label: 'Meh',
        title: 'Meh…',
        text: 'Non ha convinto. C\'è di meglio sullo scaffale.',
    },
    {
        value: 'bleah',
        emoji: '🤮',
        label: 'Bleah',
        title: 'Bleah!',
        text: 'Che brutto ricordo. Rimettilo giù, piano piano.',
    },
];

export const UNRATED = {
    title: 'Mai provato!',
    text: 'Dai un voto: la prossima volta te lo ricordo io.',
};

export function findRating(value) {
    return RATINGS.find((rating) => rating.value === value) ?? null;
}
