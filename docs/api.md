# API Documentation

Endpoint JSON di Gnuff, come definiti in `routes/web.php` e `routes/api.php`.

## Autenticazione

Tutti gli endpoint richiedono un utente autenticato con **cookie di sessione**. Le rotte `/api/*` usano `auth:sanctum` in modalità SPA: l'app non emette token personali, quindi `Authorization: Bearer` non è utilizzabile. Le richieste di scrittura richiedono il token CSRF (axios lo invia da solo).

## Autorizzazioni

- Valutazioni e liste sono accessibili solo al proprietario e ai membri della lista: negli altri casi la risposta è `403`.
- Rinomina, eliminazione e invito sono riservati al proprietario della lista.
- Il catalogo prodotti è **condiviso**: ogni utente autenticato può modificare qualsiasi prodotto. L'eliminazione, che cancella anche le valutazioni di tutti, è possibile solo da console con `artisan product:delete {id o barcode}`.

## Prodotti

| Metodo | URL | Descrizione |
|--------|-----|-------------|
| `GET` | `/api/products` | Elenco paginato, ordinato per nome |
| `GET` | `/product/{barcode}` | Cerca un prodotto, anche su OpenFoodFacts |
| `POST` | `/product` | Crea o aggiorna un prodotto |
| `PUT` | `/product/{barcode}` | Aggiorna un prodotto, o lo crea se manca |
| `POST` | `/product/{barcode}/image` | Carica l'immagine |

`{barcode}` ammette lettere, cifre, `-` e `_`, fino a 64 caratteri.

### GET `/api/products`

| Parametro | Tipo | Descrizione |
|-----------|------|-------------|
| `per_page` | integer | Da 1 a 100, default 100 |
| `page` | integer | Pagina |
| `list_id` | integer | Solo i prodotti valutati in questa lista, che deve essere accessibile all'utente |

Risposta: paginazione standard Laravel (`data`, `current_page`, `last_page`, `total`, ...).

### GET `/product/{barcode}`

OpenFoodFacts viene interrogato solo se al prodotto locale mancano nome o immagine. I prodotti trovati con un nome vengono salvati.

```json
{
  "product": {
    "barcode": "8004702812345",
    "name": "Pasta",
    "image_url": "/storage/products/ab/cd/8004702812345-abc123.jpg"
  },
  "rating": "ok",
  "rating_id": 5,
  "author_name": "Mario",
  "rated_at": "2026-12-31T10:00:00.000000Z"
}
```

- `rating`, `rating_id`, `author_name` (chi ha dato il voto) e `rated_at` (ultima modifica) si riferiscono alla lista attiva e sono nulli se il prodotto non è valutato.
- Prodotto inesistente: `200` con `"not_found": true` e `name` nullo.
- Prodotto presente su OpenFoodFacts ma senza nome: `200` con `name` nullo; non viene salvato.
- OpenFoodFacts non raggiungibile e nessun dato locale: `502` con codice `OFF_LOOKUP_FAILED`.

### POST `/product` e PUT `/product/{barcode}`

| Campo | Regole |
|-------|--------|
| `barcode` | Obbligatorio, solo per `POST` |
| `name` | Obbligatorio, max 255 caratteri |
| `image_url` | Opzionale: percorso `/storage/` o URL `http(s)` |

Le immagini remote vengono scaricate e salvate in locale. Sono accettati solo host con indirizzo IP pubblico e file fino a 10 MB; altrimenti la risposta è `422` con codice `IMAGE_CACHE_FAILED`.

### POST `/product/{barcode}/image`

Campo `image_base64`: data URI JPEG, PNG o WebP, max 5 MB e 25 megapixel. L'immagine viene ricodificata in JPEG senza metadati. Se il prodotto non esiste viene creato.

## Valutazioni

| Metodo | URL | Descrizione |
|--------|-----|-------------|
| `POST` | `/rate`, `/api/rate` | Crea o aggiorna la valutazione nella lista attiva |
| `PUT` | `/api/rate/{id}` | Modifica una valutazione |
| `DELETE` | `/api/rate/{id}` | Elimina una valutazione |
| `GET` | `/user/ratings`, `/api/user/ratings` | Ultime 10 valutazioni della lista attiva |
| `GET` | `/api/ratings` | Elenco paginato (`list_id`, `per_page` da 1 a 100 con default 10) |

`POST` richiede `barcode` e `value`; `PUT` solo `value`. Valori ammessi: `gnuf`, `ok`, `meh`, `bleah`. Senza `list_id`, `/api/ratings` usa la lista attiva.

```json
{ "barcode": "8004702812345", "value": "gnuf" }
```

## Liste

`GET /lists/active-and-all` restituisce `{ "active": {...}, "all": [...] }`.

Le altre rotte `/lists` (creazione, modifica, eliminazione, `invite`, `accept`, `decline`, `active`) rispondono con un redirect Inertia, non con JSON.

### Inviti

1. Il proprietario chiama `POST /lists/{id}/invite` con `email` di un utente registrato. Errore se l'utente non esiste, fa già parte della lista o è già stato invitato.
2. L'invitato vede l'invito nella pagina Liste, segnalato nella navigazione. Finché non accetta **non ha accesso** alla lista. Non viene inviata alcuna email.
3. `POST /lists/{id}/accept` lo aggiunge ai membri, `POST /lists/{id}/decline` elimina l'invito. Senza un invito valido la risposta è `403`. Dopo un rifiuto il proprietario può invitarlo di nuovo.
4. Prima della risposta il proprietario può ritirare l'invito con `DELETE /lists/{id}/invitations/{userId}`.

### Membri

`DELETE /lists/{id}/members/{userId}` rimuove un membro. Il proprietario può rimuovere chiunque tranne sé stesso; un membro può rimuovere solo sé stesso, cioè uscire dalla lista. Negli altri casi la risposta è `403`. Le valutazioni già inserite restano nella lista.

## Rate Limiting

Le API sono protette da rate limiting:

| Middleware | Limite | Scopo |
|------------|--------|-------|
| `throttle:api` | 60 richieste/minuto per utente | Generale |
| `throttle:product_lookup` | 30 richieste/minuto per utente | Lookup prodotto lato Gnuff |
| `throttle:6,1` | 6 richieste/minuto per IP | Registrazione, richiesta e conferma reset password |

Il lookup prodotto può chiamare OpenFoodFacts. Per rispettare i limiti upstream di OpenFoodFacts, Gnuff applica anche una quota server-wide prima di effettuare chiamate reali all'API esterna. Questa quota è conteggiata solo sui cache miss e usa l'identità del server Gnuff, non l'IP del client.

| Origine | Limite | Chiave |
|---------|--------|--------|
| Gnuff API generale | 60 richieste/minuto | utente o IP client |
| Gnuff product lookup | 30 richieste/minuto | utente o IP client |
| OpenFoodFacts product read | 15 richieste/minuto | server Gnuff |

Le intestazioni di risposta includono i limiti correnti:

```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 58
```

Quando OpenFoodFacts restituisce `429`, `503` o un timeout, Gnuff evita nuove chiamate reali per un breve intervallo, usa la cache locale quando disponibile e restituisce un errore controllato con `error_code` nei `details`, ad esempio `OFF_RATE_LIMITED` o `OFF_UNAVAILABLE`.

---

## Errori

```json
{
  "success": false,
  "code": "IMAGE_CACHE_FAILED",
  "message": "Messaggio descrittivo",
  "error": "Messaggio descrittivo",
  "request_id": "uuid",
  "details": {}
}
```

| Codice | HTTP | Descrizione |
|--------|------|-------------|
| `VALIDATION_ERROR` | 422 | Dati non validi, dettagli in `errors` |
| `UNAUTHENTICATED` | 401 | Utente non autenticato |
| `HTTP_ERROR` | 403, 404, 429, ... | Altri errori HTTP |
| `INTERNAL_SERVER_ERROR` | 500 | Errore non gestito |
| `OFF_LOOKUP_FAILED` | 502 | OpenFoodFacts non disponibile, causa in `details.error_code` |
| `IMAGE_CACHE_FAILED` | 422 | Immagine remota rifiutata o non scaricabile |
| `IMAGE_DECODE_FAILED`, `IMAGE_NORMALIZATION_FAILED` | 422 | Immagine caricata non leggibile |
| `ACTIVE_LIST_MISSING` | 422 | L'utente non ha liste |
