# cruscotto — Specifica

Un pannello personale che, in una sola schermata, dice per ognuno dei miei 10–20 progetti Next.js su Vercel:
**cosa è rotto, cosa va aggiornato, cosa va tenuto d'occhio** — e mi avvisa quando qualcosa cambia.

Uso: solo io. Account: GitHub `papalino93`, Vercel `papalino93` (Hobby, personale).

---

## 1. Principi

- **Zero manutenzione manuale.** La lista dei progetti si scopre da sola da Vercel (ogni progetto Vercel → repo GitHub collegato). Un nuovo progetto creato con `/create-new-project` compare da solo.
- **Una domanda per schermata.** Home = "cosa devo fare oggi?". Dettaglio = "come sta questo progetto?".
- **Ogni avviso dice cosa fare.** Non "Next 14.2.3", ma "Next è 2 major indietro → aggiorna a 15.x".
- **Snapshot, non chiamate live.** Un job raccoglie i dati e li salva; la UI legge l'ultimo snapshot (veloce, niente rate limit).

---

## 2. Cosa controlla (il cuore del progetto)

Ogni controllo produce un esito: 🔴 **Problema** · 🟡 **Da aggiornare** · 🔵 **Da monitorare** · 🟢 OK.
Lo stato del progetto = il peggiore dei suoi controlli.

### 🔴 Problemi — qualcosa è rotto o lo sarà a breve
| Controllo | Regola | Fonte |
|---|---|---|
| Deploy di produzione fallito | ultimo deploy `target=production` in `ERROR` | Vercel `GET /v6/deployments` |
| Sito irraggiungibile | URL di produzione ≠ 200 o > 10 s | fetch diretto |
| Sito "vuoto" | 200 ma HTML senza CSS `/_next/static/*.css` (stesso controllo della skill) | fetch diretto |
| Vulnerabilità gravi | alert Dependabot aperti con severità `critical`/`high` | GitHub `GET /repos/{o}/{r}/dependabot/alerts` |
| CI rossa su main | ultimo workflow run su `main` fallito (se esistono Actions) | GitHub `GET /repos/{o}/{r}/actions/runs` |
| Dominio mal configurato | dominio custom con config errata | Vercel domains config API |
| Certificato SSL in scadenza | scade entro 14 giorni (domini custom) | TLS handshake |
| Repo/progetto scollegato | progetto Vercel senza repo GitHub collegato, o repo `papalino93` Next.js senza progetto Vercel | incrocio delle due liste |

### 🟡 Da aggiornare — funziona, ma sta invecchiando
| Controllo | Regola | Fonte |
|---|---|---|
| Next.js indietro | versione in `package.json` vs `latest` su npm (major = giallo forte, minor = giallo) | GitHub contents API + `registry.npmjs.org/next/latest` |
| React / TypeScript / ESLint / Tailwind indietro | stesso confronto | idem |
| Tailwind v3 | ancora su v3 (scelta voluta su Node 18 — segnalare come "migrabile a v4") | `package.json` |
| Node versione deprecata | `nodeVersion` del progetto Vercel deprecata (es. 18.x) | Vercel `GET /v9/projects` |
| Node locale pinnato | `engines`/pin legati a Node 18 | `package.json` |
| Vulnerabilità medie/basse | alert Dependabot `medium`/`low` | Dependabot |
| PR di Dependabot in attesa | PR aperte da `dependabot[bot]` | GitHub pulls |
| `vercel.json` senza framework | manca `{ "framework": "nextjs" }` (la trappola della skill) | GitHub contents |
| Branch `master` | default branch ≠ `main` | GitHub repo API |

### 🔵 Da monitorare — non urgente, ma da sapere
| Controllo | Regola |
|---|---|
| Progetto dormiente | nessun commit da > 90 giorni (decidere: archiviare o tenere?) |
| Issue / PR aperte | conteggio, e più vecchia di 30 giorni |
| Build lenta | durata ultima build > 2× media degli ultimi 10 deploy |
| Sito lento | tempo di risposta > 2× la media storica |
| Deploy di anteprima in errore | ultimi deploy preview falliti |
| Commit non deployati | ultimo commit su `main` più recente dell'ultimo deploy di produzione |
| Repo senza README / descrizione | igiene |

### 🗓️ Scadenze — chiavi, token, domini, abbonamenti
Tutto ciò che ha una data di fine. Soglie: 🔵 a 60 giorni · 🟡 a 30 · 🔴 a 7 giorni e quando è scaduto.

**Inventario delle chiavi, automatico.** Per ogni progetto il cruscotto legge da Vercel **i nomi** delle variabili d'ambiente (`GET /v9/projects/{id}/env`), **mai i valori**. Riconosce il servizio dal nome (`BREVO_API_KEY` → Brevo, `STRIPE_*` → Stripe, `RESEND_*` → Resend, ecc.). Una chiave nuova senza scadenza registrata diventa un'azione: "Nuova chiave BREVO_API_KEY su <progetto>: scade? Indica la data o segna 'non scade'".

**Scadenze lette in automatico, dove l'API le espone:**
| Cosa | Fonte |
|---|---|
| Token GitHub del cruscotto | header `github-authentication-token-expiration` delle risposte API |
| Token Vercel | elenco token dell'account Vercel (campo di scadenza) |
| Domini comprati su Vercel | API domini Vercel (data di scadenza/rinnovo) |
| Certificati SSL | handshake TLS (già nei controlli 🔴) |

**Scadenze inserite a mano** (la maggior parte dei servizi, Brevo compreso, non espone la scadenza della chiave via API):
- form "Aggiungi scadenza": progetto (o "globale"), tipo (chiave API / dominio esterno / abbonamento / piano free o trial / altro), servizio, variabile collegata, data, link dove rinnovarla, nota.
- salvate nel database del cruscotto, **non** nei repo, che sono pubblici.
- esempio: `BREVO_API_KEY` · progetto X · scade 12/2027 · link alla pagina chiavi di Brevo.

**Coerenza:** se una variabile registrata sparisce da Vercel → "Scadenza orfana, la rimuovo?". Se una chiave viene ruotata (la variabile su Vercel cambia data di modifica) → "La chiave è stata cambiata: aggiorna la scadenza".

### Inventario (non è un controllo, ma va mostrato)
Nome · URL di produzione · domini custom · repo · versione Next/React/Node · ultimo commit (data + messaggio) · ultimo deploy (data + stato + durata) · data di creazione.

---

## 3. Schermate

1. **Home — "Cosa devo fare"**
   - In alto: contatori 🔴 / 🟡 / 🔵 / 🟢.
   - **Lista azioni**: tutti gli esiti non-verdi di tutti i progetti, ordinati per gravità, ognuno con progetto, cosa fare, link diretto (al deploy, all'alert, alla PR).
   - Sotto: **griglia progetti**, una card per progetto con semaforo, ordinate dal peggiore.
   - Pulsante "Aggiorna ora" + "ultimo controllo: 12 min fa".
2. **Dettaglio progetto** — inventario, tutti i controlli con esito, storico ultimi 30 giorni (uptime, durata build, tempo di risposta), link rapidi (sito, repo, Vercel, Dependabot).
3. **Dipendenze — vista trasversale** — tabella progetti × pacchetti (next, react, typescript, tailwind, node) con le versioni colorate: si vede in un colpo chi è rimasto indietro.
4. **Scadenze** — linea del tempo di tutte le scadenze di tutti i progetti, dalla più vicina; chiavi senza data evidenziate; form per aggiungere/modificare.
5. **Silenzia** — posso marcare un avviso come "lo so, ignora" (per sempre o fino a una data), es. "Tailwind v3 su questo progetto va bene così".

---

## 4. Avvisi

- **Al cambio di stato**: quando un progetto passa a 🔴 (o torna verde) → notifica immediata.
- **Nuovo progetto trovato**: un messaggio, una volta sola, con i link e le cose da sistemare (i suoi rossi non arrivano anche come "nuovi problemi").
- **Riepilogo giornaliero** al mattino: "2 problemi, 5 aggiornamenti, 1 nuovo progetto".
- Canale: **Telegram** (bot, gratis, arriva sul telefono) — in alternativa email con Resend.
- Mai lo stesso avviso due volte: si notifica solo il cambiamento.

---

## 5. Architettura

- **Stack**: Next.js (App Router, TypeScript, Tailwind) creato con `/create-new-project cruscotto`, deploy su Vercel.
- **Raccolta dati**: route `POST /api/collect` che per ogni progetto esegue i controlli in parallelo e salva uno snapshot.
- **Pianificazione**:
  - Vercel Cron sul piano Hobby gira **al massimo una volta al giorno** → usarlo per il riepilogo giornaliero completo.
  - Per controlli frequenti (uptime/deploy ogni 30 min) usare un **GitHub Actions schedule** nel repo `cruscotto` che chiama `/api/collect` con un secret.
  - Pulsante "Aggiorna ora" per il controllo on-demand.
- **Storage**: Postgres (Neon, piano free, dal Marketplace Vercel). Tabelle: `projects`, `snapshots`, `check_results`, `mutes`, `notifications_sent`.
- **Accesso**: solo io — middleware con password (`CRUSCOTTO_PASSWORD`) e cookie firmato. Le route `/api/collect` richiedono `CRON_SECRET`.
- **Segreti (env su Vercel)**:
  - `GITHUB_TOKEN` — fine-grained PAT, solo lettura: Metadata, Contents, Actions, Dependabot alerts, Pull requests, Issues, su tutti i repo `papalino93`.
  - `VERCEL_TOKEN` — token personale Vercel (serve anche per leggere i nomi delle variabili d'ambiente, mai i valori).
  - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `CRON_SECRET`, `CRUSCOTTO_PASSWORD`, `DATABASE_URL`.
- **Limiti**: 20 progetti × ~10 chiamate GitHub = ~200 chiamate per giro, ben sotto il limite di 5000/ora. Cache delle versioni npm per giro.
- **Estendibilità**: ogni controllo è un modulo `checks/<nome>.ts` con `run(project) → { level, title, action, link }`. Aggiungere un controllo = aggiungere un file.

> Endpoint e campi delle API Vercel/GitHub vanno verificati contro la documentazione attuale in fase di implementazione.

---

## 6. Fasi

| Fase | Contenuto | Risultato |
|---|---|---|
| **1 — Inventario + problemi** | auth, scoperta progetti, controlli 🔴, home + griglia | so subito cosa è rotto |
| **2 — Aggiornamenti + scadenze** | controlli 🟡, vista dipendenze, inventario chiavi, scadenze automatiche e manuali, silenzia | so cosa aggiornare e cosa sta per scadere |
| **3 — Monitoraggio + avvisi** | storage storico, controlli 🔵, GitHub Actions schedule, Telegram | non devo più aprirlo per sapere se qualcosa va male |
| **4 — Extra (opzionali)** | Lighthouse/Core Web Vitals, uso risorse Vercel, azioni rapide (redeploy, merge PR Dependabot), test di validità delle chiavi (chiamata innocua al servizio per verificare che la chiave funzioni ancora) | |

Ogni fase si chiude solo con verifica reale: dashboard deployata che mostra dati veri dei miei progetti, e un caso rosso provocato apposta (es. un URL finto) che compare e notifica.

---

## 7. Fuori scope

Multi-utente, team, progetti non Vercel, modifica automatica del codice dei progetti, analytics di traffico.
