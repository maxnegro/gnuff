/**
 * I quattro voti, con i testi mostrati nella schermata del risultato.
 * `solo` e `shared` si rivolgono a chi usa una lista personale o condivisa.
 */
export const RATINGS = [
    {
        value: 'gnuf',
        emoji: '😋',
        label: 'Gnuf',
        title: 'Gnuuuf!',
        solo: 'Ti è piaciuto un sacco. Nel carrello, di corsa!',
        shared: 'Vi è piaciuto un sacco. Nel carrello, di corsa!',
    },
    {
        value: 'ok',
        emoji: '😊',
        label: 'Ok',
        title: 'Okkei!',
        solo: 'Ti è piaciuto, senza fuochi d\'artificio. Si può riprendere.',
        shared: 'Vi è piaciuto, senza fuochi d\'artificio. Si può riprendere.',
    },
    {
        value: 'meh',
        emoji: '😐',
        label: 'Meh',
        title: 'Meeeh…',
        solo: 'Non ti ha convinto. C\'è di meglio sullo scaffale.',
        shared: 'Non vi ha convinto. C\'è di meglio sullo scaffale.',
    },
    {
        value: 'bleah',
        emoji: '🤮',
        label: 'Bleah',
        title: 'Bleeeah!',
        solo: 'Che brutto ricordo. Rimettilo giù, piano piano.',
        shared: 'Che brutto ricordo. Rimettetelo giù, piano piano.',
    },
];

export const UNRATED = {
    title: 'Com\'era?',
    solo: 'Dai un voto: la prossima volta te lo ricordo io.',
    shared: 'Date un voto: la prossima volta ve lo ricordo io.',
};

export function findRating(value) {
    return RATINGS.find((rating) => rating.value === value) ?? null;
}
