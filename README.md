# gnuff - Database di Prodotti Alimentari con Valutazioni Utente

## Descrizione del Progetto
Gnuff è un'applicazione Laravel 13 che permette di mantenere un database di prodotti alimentari, assegnando a ciascuno un gradimento basato sull'esperienza personale dell'utente. Il sistema consente di valutare l'acquisto di prodotti quando si trova al supermercato, grazie a un'interfaccia intuitiva e a un database ben organizzato.

## Stato Attuale dell'Applicazione
- **Backend**: Laravel 13 con Sanctum per l'autenticazione API.
- **Frontend**: Inertia.js + Vue 3, gestito tramite Vite.
- **Database**: SQLite di default, con supporto per MySQL/PostgreSQL.
- **Container**: Docker (Sail) per l'ambiente di sviluppo.
- **Funzionalità operative**:
  - Gestione di liste di prodotti.
  - Visualizzazione, creazione, aggiornamento e cancellazione di prodotti.
  - Valutazione dei prodotti con rating (`gnuf`, `ok`, `meh`, `bleah`).
  - Integrazione con l'API di **OpenFoodFacts** per recuperare informazioni sui prodotti tramite barcode.
  - Upload e crop immagini prodotto (JPEG/PNG/WebP, max 5MB).
  - API RESTful protette da Sanctum per operazioni su prodotti, liste e rating.
  - Interfaccia web SPA con Inertia.js per una UX fluida.
  - Mobile-first responsive design con supporto touch gestures.

## Tecnologie Utilizzate
- **Backend**: Laravel 13 (PHP 8.3+), Laravel Sanctum, Inertia.js
- **Frontend**: Inertia.js + Vue 3, Ziggy, Tailwind CSS
- **Sviluppo**: Docker (Sail), Vite, npm
- **Database**: SQLite (di default), supporto per MySQL/PostgreSQL
- **Testing**: PHPUnit, Pest, Collision

## Script Utili
- `./vendor/bin/sail up -d` – Avvia l'ambiente di sviluppo completo (server, queue, log, Vite).
- `./vendor/bin/sail artisan migrate` – Esegue le migrazioni.
- `./vendor/bin/sail npm run dev` – Compila le viste Vue in modalità sviluppo.
- `./vendor/bin/sail npm run build` – Compila le viste Vue per produzione.

## Deployment in Produzione

Dopo il deploy dell'applicazione, eseguire le seguenti operazioni **in ordine**:

### 1. Installare dipendenze (se non già fatto)
```bash
composer install --no-dev --optimize-autoloader
npm ci --include=dev
npm run build
npm prune --omit=dev
```

### 2. Configurare l'ambiente
```bash
cp .env.example .env
php artisan key:generate
```
Assicurarsi che `.env` contenga:
- `APP_DEBUG=false`
- `APP_ENV=production`
- Configurazione corretta di database, mail, cache, etc.

### 3. Eseguire migrazioni
```bash
php artisan migrate --force
```

### 4. **Creare il symlink per il storage (ESSENZIALE)**
```bash
php artisan storage:link
```
> **⚠️ CRITICO**: Questo comando collega `/public/storage` a `storage/app/public` ed è necessario per l'accesso alle immagini in cache dei prodotti. Senza questo symlink, le immagini scaricate dalla API OpenFoodFacts non verranno visualizzate.

### 5. Ottimizzare la configurazione
```bash
php artisan config:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache
```
> **Nota**: L'applicazione usa Predis come client Redis per massima compatibilità. Assicurarsi che `REDIS_CLIENT=predis` nel `.env` o installare l'estensione PHP `phpredis`.

### 6. Impostare i permessi su directory critiche
```bash
chmod -R 775 storage/logs
chmod -R 775 storage/app
chmod -R 775 bootstrap/cache
chmod -R 775 public/storage
chown -R www-data:www-data storage bootstrap/cache public/storage
```

## API Utilizzate
### OpenFoodFacts
- **Endpoint**: `https://world.openfoodfacts.org/api/v0/product/{barcode}.json`
- **Scopo**: Recuperare nome, immagine e altre informazioni nutrizionali di un prodotto a partire dal barcode.
- **Utilizzo**: Il servizio `App\Services\OpenFoodFactsService` effettua la chiamata e restituisce i dati al `ProductController`.

### API interne (protette da Sanctum)
| Metodo | URL | Controller | Descrizione |
|--------|-----|------------|-------------|
| `GET` | `/api/products` | `ProductController@apiIndex` | Lista paginata di tutti i prodotti (opzionale filtro per `list_id`). |
| `GET` | `/api/product/{barcode}` | `ProductController@show` | Dettagli di un prodotto, con integrazione OpenFoodFacts. |
| `POST` | `/api/product/{barcode}/image` | `ProductController@updateImage` | Upload immagine prodotto (Base64 JPEG/PNG/WebP, max 5MB). |
| `PUT` | `/api/product/{barcode}` | `ProductController@update` | Aggiorna nome e immagine di un prodotto. |
| `DELETE` | `/api/product/{product}` | `ProductController@destroy` | Rimuove un prodotto. |
| `POST` | `/api/product` | `ProductController@store` | Crea o aggiorna un prodotto. |
| `POST` | `/api/rate` | `RatingController@store` | Salva un rating per il prodotto nella lista attiva. |
| `GET` | `/api/user/ratings` | `RatingController@userRatings` | Recupera gli ultimi rating dell'utente. |
| `GET` | `/api/ratings` | `RatingController@index` | Lista paginata di rating (filtrabile per `list_id`). |
| `PUT` | `/api/rating/{rating}` | `RatingController@update` | Aggiorna un rating esistente. |
| `DELETE` | `/api/rating/{rating}` | `RatingController@destroy` | Elimina un rating. |
| `GET` | `/api/lists/active-and-all` | `ProductListController@activeAndAll` | Restituisce la lista attiva e tutte le liste dell'utente. |
| `GET` | `/api/lists` | `ProductListController@index` | Lista tutte le liste dell'utente. |
| `POST` | `/api/lists` | `ProductListController@store` | Crea una nuova lista. |
| `PUT` | `/api/lists/{productList}` | `ProductListController@update` | Aggiorna una lista esistente. |
| `DELETE` | `/api/lists/{productList}` | `ProductListController@destroy` | Elimina una lista. |
| `POST` | `/api/lists/{productList}/invite` | `ProductListController@invite` | Invia un invito a un altro utente. |
| `POST` | `/api/lists/{productList}/accept` | `ProductListController@acceptInvite` | Accetta un invito a una lista. |
| `POST` | `/api/lists/{productList}/decline` | `ProductListController@declineInvite` | Rifiuta un invito a una lista. |
| `POST` | `/api/lists/{productList}/active` | `ProductListController@setActive` | Imposta la lista attiva per la sessione. |

> **Nota**: Tutte le rotte API sono prefissate con `/api` e richiedono un token Sanctum valido.

## Database
- File SQLite preconfigurato (`database/database.sqlite`).
- Migrazioni per tabelle base (utenti, prodotti, rating, liste).

## Test
- Esegui `./vendor/bin/sail artisan test` per lanciare i test unitari e di integrazione.
- Esegui `./vendor/bin/sail npm run test` per i test frontend Vue.

- Esegui `./vendor/bin/sail bin phpstan analyse --memory-limit=1G` per l'analisi statica (Larastan, livello 7, 0 segnalazioni).

## Documentazione API
Per la documentazione completa delle API RESTful, vedi [docs/api.md](docs/api.md).

--- 

*Questo README è stato aggiornato per riflettere lo stato corrente dell’applicazione e le API disponibili.*