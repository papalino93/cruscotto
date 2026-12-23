# cruscotto

Pannello personale che dice, per ognuno dei miei progetti Next.js su Vercel, **cosa è rotto, cosa va aggiornato, cosa tenere d'occhio** e mi avvisa su Telegram quando qualcosa cambia. Specifica completa: [SPEC.md](./SPEC.md).

- **Live:** https://cruscotto-psi.vercel.app (accesso con password)
- **Stack:** Next.js 16 (App Router, TypeScript, Tailwind v4) · Neon Postgres · Vercel

## Come funziona

1. `POST /api/collect` scopre i progetti da Vercel (ognuno → repo GitHub collegato), esegue i controlli in parallelo e salva uno **snapshot** nel database. La UI legge sempre l'ultimo snapshot.
2. **Pianificazione:** GitHub Actions (`.github/workflows/collect.yml`) chiama `/api/collect` ogni 30 minuti (è una richiesta: GitHub salta molte esecuzioni pianificate, a dicembre 2026 ne partiva una ogni 3–8 ore); il cron di Vercel (`/api/cron/daily`, 06:00 UTC) fa il giro completo e manda il riepilogo del mattino.
3. **Avvisi** (`src/lib/notify.ts`): solo il cambiamento. Un rosso nuovo → un messaggio; quando sparisce → "risolto". Il registro è la tabella `notifications_sent`.

## Pagine

- **Progetti** (`/`): tutti i progetti con icona del sito, stato e link rapidi (sito, repo, Vercel). Una card porta al **dettaglio** (`/progetti/[nome]`): spiegazione in chiaro, un tasto che apre, pronto da copiare, un unico prompt per Claude Code con tutti i problemi aperti (cosa correggere, cosa solo segnalare), problemi, salute degli ultimi 30 giorni, inventario.
- **Problemi** (`/problemi`): tutto ciò che non è verde, filtrabile per gravità e progetto, raggruppabile per gravità o per progetto (filtri nell'indirizzo, quindi condivisibili).
- **Analytics** (`/analytics`): visitatori e visualizzazioni degli ultimi 30 giorni di tutti i siti con Vercel Web Analytics attivo (totali, andamento giornaliero, confronto settimanale, provenienza e paesi), più l'elenco dei siti da attivare. Nel dettaglio di ogni progetto: grafico giornaliero, pagine più viste, provenienza, paesi e dispositivi. Dati dall'[API Web Analytics](https://vercel.com/docs/analytics/web-analytics-api) (`src/lib/analytics.ts`), riletti al massimo ogni 3 ore (subito con "Aggiorna ora"), stesso `VERCEL_TOKEN`.
- **Dipendenze**, **Scadenze** (schede: in scadenza / senza data / non scadono; filtro per progetto), **Silenziati**.
- In fondo a ogni pagina: versione e build in uso.

## Aggiungere un controllo

Un file in `src/checks/` che esporta `run(ctx) → CheckResult[]` (`{ key, level, title, action, link }`), registrato in `src/checks/index.ts`. `ctx` offre dati già in cache per progetto (deploy, sito, package.json, alert Dependabot, PR…).

## Variabili d'ambiente (Vercel, production)

`DATABASE_URL` (Neon) · `CRUSCOTTO_PASSWORD` · `SESSION_SECRET` · `CRON_SECRET` · `VERCEL_TOKEN` · `VERCEL_TEAM_ID` · `GITHUB_TOKEN` (fine-grained, **sola lettura**) · `TELEGRAM_BOT_TOKEN` · `TELEGRAM_CHAT_ID` · `CRUSCOTTO_URL`.
Secret della GitHub Action (repo): `CRON_SECRET`, `CRUSCOTTO_URL`.

Il cruscotto legge da Vercel **solo i nomi** delle variabili d'ambiente degli altri progetti, mai i valori.

## Dati personali

Le scadenze delle chiavi stanno nel database, non nel repo (pubblico). `inventario.md` è in `.gitignore`; per importarlo:
`vercel env pull .env.local && node --env-file=.env.local scripts/import-inventario.mjs inventario.md`.
Schema DB: `src/lib/schema.ts` (applicato in automatico; `node scripts/migrate.mjs` per farlo a mano).

## Sviluppo

```bash
npm install && vercel env pull .env.local   # solo DATABASE_URL è sicuro da scaricare
npm run build && npm run lint
```
