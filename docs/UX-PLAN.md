# Piano UX Premium — Gnuff

Revisione completa dell'interfaccia per un'esperienza premium.
Approccio mobile-first, supporto temi sistema chiaro/scuro, gestione CSS centralizzata.

> Ogni step è indipendente, committabile e testabile.
> Spunta ogni task al completamento.

---

## Step 1 — Componente `AppToast` + pulizia notifiche ✅

**Branch:** `feat/app-toast`  
**Stato:** Completato — 52/52 test verdi

Elimina il codice notifica duplicato in ogni pagina (`v-if="notification"` + classi dinamiche ripetute).

- [x] Creare `resources/js/Components/AppToast.vue`
  - Nessuna prop: legge lo stato da `useToast()` (singleton reattivo)
  - Transition CSS con `app-surface`, `app-border`, colori via CSS vars
  - Auto-dismiss dopo 2.5 s
- [x] Creare `resources/js/composables/useToast.ts` — composable `show(msg, type)` + `clear()`
- [x] Aggiungere `.app-toast`, `.app-toast--success`, `.app-toast--error` in `app.css`
- [x] Sostituire il blocco notifica in `Pages/Product/List.vue` con `<AppToast>`
- [x] Sostituire il blocco notifica in `Pages/ProductList/Index.vue` con `<AppToast>`
- [x] Test `app-toast.test.js`: non visibile senza messaggi
- [x] Test: appare con classe corretta su successo e su errore
- [x] Test: scompare automaticamente dopo 2500 ms (fake timers)
- [x] Test: `aria-live="polite"` presente per screen reader

---

## Step 2 — NavLink e ResponsiveNavLink allineati al design system ✅

**Stato:** Completato — 56/56 test verdi, build ok

Rimuove i colori `indigo-*` hardcoded (non sono il brand) e i `dark:` utility inline dove i CSS vars bastano.

- [x] Aggiungere `.app-nav-link`, `.app-nav-link--active` in `app.css`
- [x] Aggiungere `.app-nav-link-mobile`, `.app-nav-link-mobile--active` in `app.css`
- [x] Refactor `Components/NavLink.vue` — usare le nuove classi CSS
- [x] Refactor `Components/ResponsiveNavLink.vue` — usare le nuove classi CSS
- [x] Verificare visivamente: nessun `indigo-*` / `emerald-*` hardcoded rimasto
- [x] Test: link attivo ha stile corretto in light e dark (`nav-links.test.js`)
- [x] Test: nessuna regressione su `layouts.test.js`

---

## Step 3 — `Modal.vue` refactor nel design system ✅

**Stato:** Completato — 60/60 test verdi, build ok

`Modal.vue` usa ancora `bg-gray-500 opacity-75` e `bg-white` hardcoded, ignorando il design system.

- [x] Aggiungere `.app-modal-overlay`, `.app-modal-backdrop` e `.app-modal-content` in `app.css`
  - Overlay/Backdrop: `bg-slate-950/55 backdrop-blur-sm`
  - Contenuto: CSS vars (`--app-surface`, `--app-border`, `--app-shadow`, `--app-text`) + `rounded-t-[28px] sm:rounded-[28px]` (bottom-sheet su mobile)
- [x] Refactor `Components/Modal.vue` — rimuovere classi hardcoded, usare le nuove
- [x] Allineare la transition (slide-up da basso su mobile, scale su desktop)
- [x] Verificare che `Profile/Edit.vue` e qualunque consumer di `Modal.vue` non regredisca
- [x] Test: apertura/chiusura animata (`modal.test.js`)
- [x] Test: chiusura con ESC e tap fuori area (`modal.test.js`)

---

## Step 4 — Rating selector visivo (da `<select>` a tasti emoji) ✅

**Stato:** Completato — 64/64 test verdi, build ok

Il `<select>` di `RatingSelectForm.vue` è inadeguato per un'app che vive di emoji rating.
Sostituire con griglia 2×2 di tasti grandi, visivamente selezionabili.

- [x] Aggiungere `.app-rating-btn` e `.app-rating-btn--active` in `app.css`
- [x] Refactor `Components/RatingSelectForm.vue`
  - Rimosso `<select>`
  - Aggiunto `<div role="radiogroup">` con un `<button type="button" role="radio">` per ogni opzione
  - Gestiti `aria-checked`, keyboard navigation (Tab + Space/Enter) e disabilitazione submit se rating vuoto
- [x] Verificato che `ProductRatingModal.vue` passi correttamente `v-model:rating` e `ratingOptions` con emoji/label separati
- [x] Test: selezione visiva e stato attivo (`rating-select-form.test.js`)
- [x] Test: navigazione tastiera Space/Enter (`rating-select-form.test.js`)
- [x] Test: aggiornato e verificato `product-rating-modal.test.js` senza regressioni

---

## Step 5 — `Product/List.vue`: da tabella a lista card ✅

**Stato:** Completato — 65/65 test verdi, build ok

La tabella HTML con `display:block` su mobile è frammentata e diverge visivamente dalla Dashboard.
Uniformare alla struttura card già usata nelle valutazioni recenti.

- [x] Aggiunte `.app-list-header` e `.app-product-card` in `app.css` (con feedback touch `active:scale-[0.98]`, hover via CSS vars e header sticky su mobile)
- [x] Rimuovere la `<table>` e il blocco `<style scoped>` con `display:block`
- [x] Implementare lista di card con struttura identica alla Dashboard:
  - Card `.app-product-card` (`rounded-3xl p-4`)
  - Immagine `h-16 w-16 rounded-2xl object-cover`
  - Nome, barcode, emoji rating (o stato "Non ancora valutato")
- [x] Spostare ricerca + controllo sort (campo + direzione ▲/▼) in header sticky su mobile
- [x] Test: prodotti renderizzati come card e ordinamento verificati in `product-list-page.test.js`
- [x] Test: ricerca filtra correttamente (`product-list-page.test.js`)

---

## Step 6 — `ProductList/Index.vue`: modal inline per rename/delete ✅

**Stato:** Completato — 68/68 test verdi, build ok

`prompt()` e `confirm()` nativi del browser sono out-of-brand e bloccanti.

- [x] Creare `Components/AppConfirmModal.vue`
  - Slot per messaggio di conferma
  - Due pulsanti: Conferma (`app-button-danger` / `app-button-primary`) / Annulla (`app-button-secondary`)
  - Emette `confirm` e `cancel`
- [x] Creare `Components/AppInputModal.vue`
  - Input testuale pre-compilabile con focus/select automatico
  - Due pulsanti: Salva / Annulla
  - Emette `confirm(value)` e `cancel`
- [x] Sostituire `renameList()` — usa `AppInputModal` invece di `prompt()`
- [x] Sostituire `deleteList()` — usa `AppConfirmModal` invece di `confirm()`
- [x] Migliorare UI card lista:
  - Badge "owner" con `.app-badge`
  - Lista membri come testo compatto con separatore `·`
- [x] Aggiungere `.app-badge` in `app.css`
- [x] Test: rename lista mostra modal con input pre-compilato (`product-list-index.test.js`)
- [x] Test: delete lista mostra modal di conferma (`product-list-index.test.js`)
- [x] Test: nessun `window.prompt` / `window.confirm` nel sorgente (`product-list-index.test.js`)

---

## Step 7 — Layout mobile: bottom nav + barra lista collassabile ✅

**Stato:** Completato — 70/70 test verdi, build ok

Su mobile la barra "Lista attiva" occupa spazio; manca una navigazione bottom-fixed comoda col pollice.

- [x] Aggiungere `.app-bottom-nav`, `.app-bottom-nav-item` e `.app-list-pill` in `app.css`
  - `fixed bottom-0`, `min-height: 4rem`, backdrop blur, `pb-safe` (`env(safe-area-inset-bottom)`)
  - Visibile solo su `< sm` (`sm:hidden`); `.app-toast` alzato a `bottom-20 sm:bottom-6` per non sovrapporsi su mobile
- [x] Aggiungere al `tailwind.config.js` il valore `safe` per il padding bottom (safe area iPhone)
- [x] Refactor `AuthenticatedLayout.vue`:
  - Aggiunto `<nav class="app-bottom-nav">` con i 4 link (Dashboard, Scanner, Prodotti, Liste)
  - Rimosso il menu hamburger su mobile, mantenendo accesso rapido a Profilo/Logout tramite `Dropdown` compatto in alto
  - Collassata la barra "Lista attiva" in un pill compatto nel nav su mobile (`[data-test="mobile-list-pill"]`), espandibile con bottom sheet (`Modal.vue`); poi sostituito da un menu a tendina sotto il pill, lo stesso su desktop
- [x] Aggiunto `pb-20 sm:pb-0` al `<main>` per evitare contenuto coperto dalla bottom nav
- [x] Test (`layouts.test.js`): bottom nav con i 4 link, padding `pb-20 sm:pb-0`, apertura bottom sheet e cambio lista attiva dal pill mobile

---

## Step 8 — Pulizia globale: CSS vars vs `dark:` utility inline ✅

**Stato:** Completato — 70/70 test frontend + 80/80 test backend verdi, build ok

Centinaia di classi `dark:hover:bg-slate-800/80` e `:style="{ color: 'var(...)' }"` sparse nei componenti.
Centralizzare tutto in utility classes in `app.css`.

- [x] Aggiunte CSS vars `--app-accent` e `--app-danger` in `:root` (light & dark)
- [x] Aggiunti componenti `.app-status-banner`, `.app-error-text`, `.app-link`, `.app-chip`, `.app-icon-btn`, `.app-checkbox`, `.app-dropdown-link` in `@layer components`
- [x] Aggiunte in `app.css @layer utilities`:
  - `.text-soft` → `color: var(--app-text-soft)`
  - `.text-app` → `color: var(--app-text)`
  - `.border-app` → `border-color: var(--app-border)`
  - `.bg-app` → `background-color: var(--app-bg)`
  - `.bg-app-muted` / `.bg-app-accent`
  - `.app-hover`
- [x] Sostituiti tutti i `:style="{ color: 'var(--app-text-soft)' }"` e `:style="{ color: 'var(--app-text)' }"` con `.text-soft` / `.text-app`
- [x] Sostituiti tutti i `:style="{ background: 'color-mix(...)' }"` con classi centralizzate (`.app-status-banner`, `.app-chip`, `.bg-app-muted`, `.app-surface-soft`)
- [x] Rimossi `dark:*` inline da tutti i componenti e pagine Vue (usano CSS vars)
- [x] Grep di verifica finale su `resources/js/**/*.vue`: 0 occorrenze di `dark:`, `color-mix`, `:style="{ color`
- [x] Test: suite completa verde — `vendor/bin/sail npm run test` (70 passed) + `vendor/bin/sail artisan test --compact` (80 passed)

---

## Step 9 — Micro-interazioni e polish finale ✅

**Stato:** Completato — 72/72 test frontend + 80/80 test backend verdi, build ok

Dettagli che distinguono un'app "funziona" da un'app "si sente premium".

- [x] **Touch feedback** — collegato `.touch-feedback` + `.touch-active` (`@touchstart`/`@touchend`/`@touchcancel`) sulle card cliccabili di `Dashboard.vue` e `Product/List.vue`
- [x] **Skeleton loader** — creato `Components/ProductImage.vue` con `.skeleton-loader` mentre l'immagine prodotto carica e fallback automatico su placeholder (usato in `Dashboard.vue` e `Product/List.vue`)
- [x] **Transizione di pagina Inertia** — aggiunta progress bar in `AuthenticatedLayout.vue` via `router.on('start' | 'progress' | 'finish')` + `.app-progress-bar` in `app.css`
- [x] **Empty state** — sostituiti i testi piatti con icone emoji grandi e testo warm in `Dashboard.vue` (`🍽️`), `Product/List.vue` (`📦`) e `ProductList/Index.vue` (`📝`)
- [x] **ProductRatingModal su mobile** — allineata a `.app-modal-overlay`, `.app-modal-backdrop` e `.app-modal-content` con transizione bottom-sheet (slide-up) coerente con `Modal.vue`
- [x] **Focus ring** — verificato `.app-input:focus` e `.app-select:focus` coerenti in tutto il design system
- [x] Aggiunte `.app-page-enter-active` / `.app-page-leave-active` in `app.css`
- [x] Test: aggiunto `product-image.test.js` + suite completa verde (`npm run test` 72/72, `artisan test --compact` 80/80)

---

## Step 10 — Avvio diretto ✅

**Stato:** Completato

L'app installata si apre su `/`: chi ha già fatto l'accesso trova la pagina di benvenuto e deve toccare un pulsante in più.

- [x] `/` reindirizza alla dashboard chi ha già fatto l'accesso
- [x] Rimuovere da `Welcome.vue` il pulsante "Vai alla Dashboard", non più raggiungibile
- [x] Test: ospite e utente autenticato

---

## Step 11 — Codice inserito a mano ✅

**Stato:** Completato

La ricerca partiva dopo 350 ms di pausa anche con un codice incompleto, e un codice inesistente portava comunque alla valutazione.

- [x] Tastiera numerica
- [x] Ricerca automatica solo con 13 cifre e cifra di controllo valida, altrimenti con "Cerca prodotto"
- [x] Messaggio esplicito se il prodotto non esiste, con la possibilità di correggere il codice o aggiungerlo
- [x] Test: un codice parziale non avvia la ricerca

---

## Step 12 — Conferme visibili ✅

**Stato:** Completato

- [x] `AppToast` nel layout, così i messaggi appaiono in ogni pagina
- [x] `useToast` accetta un'azione opzionale (es. "Annulla")
- [x] Messaggio dopo il salvataggio e la rimozione di una valutazione; la rimozione si può annullare
- [x] Dalla dashboard il prodotto si apre subito, senza attendere il server
- [x] Test: messaggi, pulsante dell'azione, annullamento, apertura immediata

---

## Step 13 — Base mobile ✅

**Stato:** Completato

- [x] Aree di tocco di almeno 44 px
- [x] Campi a 16 px su mobile (sotto, Safari su iPhone ingrandisce la pagina)
- [x] Contrasto dei pulsanti di almeno 4,5:1
- [x] Margini di sicurezza iPhone attivi (`viewport-fit=cover`)
- [x] Rispetto di `prefers-reduced-motion`
- [x] Titolo in ogni pagina
- [x] Icona leggera nella dashboard
- [x] Angoli del pannello Prodotti su mobile
- [x] Menu utente leggibile nel tema scuro

---

## Step 14 — Dati dal server per la schermata risultato ✅

**Stato:** Completato

- [x] `/product/{barcode}` restituisce anche autore e data della valutazione
- [x] La pagina sa se la lista è condivisa (testi al singolare o al plurale)
- [x] Aggiornare `docs/api.md`

---

## Step 15 — Schermata risultato ✅

**Stato:** Completato

- [x] Voto a tutto colore, prodotto subito sotto e mascotte piccola sulla scheda
- [x] Quattro voti sempre visibili, salvati al tocco
- [x] "Annulla" ripristina il voto precedente (l'autore diventa chi annulla)
- [x] "Com'era?" per i prodotti mai valutati
- [x] Nome da compilare prima di votare, se manca
- [x] Errore di rete con "Riprova", senza perdere il codice

---

## Step 16 — Menu "⋯" ✅

**Stato:** Completato

- [x] Modifica di nome e foto
- [x] "Rimuovi valutazione" con conferma

---

## Step 17 — Scanner a tutto schermo ✅

**Stato:** Completato

Il confronto tra i lettori è concluso: resta solo Js_Barcode_Universal con il profilo camera, quindi il menu opzioni non c'è più.

- [x] Fotocamera a tutto schermo e comandi in basso
- [x] Torcia solo se supportata, dove il lettore permette di saperlo
- [x] Stato "Codice letto, cerco…" e vibrazione dove disponibile
- [x] "Avanti il prossimo!" riattiva subito la fotocamera

---

## Step 18 — Stessa schermata ovunque ✅

**Stato:** Completato

- [x] Dashboard e Prodotti aprono la schermata risultato
- [x] Rimuovere `ProductRatingModal` e i test sostituiti

---

## Step 19 — Icone SVG ✅

**Stato:** Completato

Le emoji cambiano da un sistema all'altro: restano solo per i voti.

- [x] Componente `AppIcon`, senza nuove dipendenze
- [x] Icone al posto delle emoji in navigazione, scanner, pulsanti e stati vuoti

---

## Step 20 — Colori ✅

**Stato:** Completato

- [x] Neutri caldi, in chiaro e in scuro
- [x] Verde solo per le azioni, rosa della mascotte come accento
- [x] Contrasto del testo almeno 4,5:1
- [x] Colori di sistema e della PWA allineati

---

## Step 21 — Pulsanti ✅

**Stato:** Completato

- [x] Una sola forma per tutti i pulsanti, senza sfumature né ombre
- [x] Focus da tastiera sempre visibile

---

## Step 22 — Schede a un solo livello ✅

**Stato:** Completato

- [x] Niente schede dentro altre schede
- [x] Bordo sottile al posto di ombre e sfocature; ombra solo su ciò che sta sopra la pagina

---

## Step 23 — Testi al singolare ✅

**Stato:** Completato

Gnuff serve a evitare di ricomprare ciò che non è piaciuto. I testi danno del "tu", anche nelle liste condivise.

- [x] Una sola versione dei testi dei voti, valida chiunque abbia votato
- [x] "Mai provato!" per ogni prodotto senza voto; il nome si chiede solo se non lo conosce nemmeno Open Food Facts

---

## Step 24 — Prodotti ✅

**Stato:** Completato

- [x] Un campo unico per nome e codice a barre: un EAN-13 completo apre subito il risultato
- [x] Righe compatte con il voto in evidenza
- [x] Filtro per voto e per prodotti senza voto
- [x] "Mai provato!" con la grafica del risultato quando la ricerca non trova nulla
- [x] Il catalogo si scarica solo quando si chiedono i prodotti senza voto

---

## Step 25 — Home ✅

**Stato:** Completato

- [x] Campo rosa con la mascotte, "Scansiona" e la ricerca
- [x] Ultime valutazioni nelle stesse righe di Prodotti
- [x] Barra in alto rosa su mobile, due colonne su desktop

---

## Step 26 — Liste ✅

**Stato:** Completato

- [x] Lista in uso in evidenza, con membri e inviti; le altre compatte
- [x] "Rinomina", "Elimina" ed "Esci dalla lista" nel menu "⋯"
- [x] Creazione e inviti in una finestra

---

## Step 27 — Barra di navigazione ✅

**Stato:** Completato

- [x] "Home" al posto di "Dashboard", nome dell'app al posto del riquadro con il logo
- [x] Iniziale dell'utente su schermi stretti, per lasciare spazio al nome della lista

---

## Step 28 — Consultazione senza connessione ✅

**Stato:** Completato

**Obiettivo:** al supermercato la linea è spesso assente o lenta: il voto di un prodotto già provato deve comparire lo stesso.

- [x] Home, Scanner e Prodotti si aprono dalla copia salvata, anche se la linea resta appesa
- [x] Scansione e ricerca trovano i voti salvati della lista attiva, e la schermata dice che sono una copia
- [x] Votare richiede la connessione: nessun voto resta in sospeso
- [x] All'uscita la copia si cancella

---

## Checklist trasversale (da tenere verde ad ogni step)

- [x] `vendor/bin/sail artisan test --compact` verde (80/80)
- [x] `vendor/bin/sail npm run build` senza errori
- [x] Nessuna classe `indigo-*` / `emerald-*` hardcoded introdotta
- [x] Nessun `window.prompt()` / `window.confirm()` nel sorgente
- [x] Viewport 375 px: nessun scroll orizzontale
- [x] Light e dark: contrasto testo/sfondo adeguato

---

## Progressi

| Step | Stato |
|------|-------|
| 1 — AppToast | ✅ Completato |
| 2 — NavLink design system | ✅ Completato |
| 3 — Modal design system | ✅ Completato |
| 4 — Rating selector visivo | ✅ Completato |
| 5 — Product list card | ✅ Completato |
| 6 — List inline modals | ✅ Completato |
| 7 — Bottom nav mobile | ✅ Completato |
| 8 — CSS vars cleanup | ✅ Completato |
| 9 — Micro-interazioni | ✅ Completato |
| 10 — Avvio diretto | ✅ Completato |
| 11 — Codice inserito a mano | ✅ Completato |
| 12 — Conferme visibili | ✅ Completato |
| 13 — Base mobile | ✅ Completato |
| 14 — Dati dal server | ✅ Completato |
| 15 — Schermata risultato | ✅ Completato |
| 16 — Menu "⋯" | ✅ Completato |
| 17 — Scanner a tutto schermo | ✅ Completato |
| 18 — Stessa schermata ovunque | ✅ Completato |
| 19 — Icone SVG | ✅ Completato |
| 20 — Colori | ✅ Completato |
| 21 — Pulsanti | ✅ Completato |
| 22 — Schede a un solo livello | ✅ Completato |
| 23 — Testi al singolare | ✅ Completato |
| 24 — Prodotti | ✅ Completato |
| 25 — Home | ✅ Completato |
| 26 — Liste | ✅ Completato |
| 27 — Barra di navigazione | ✅ Completato |
| 28 — Consultazione senza connessione | ✅ Completato |
