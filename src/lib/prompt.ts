import type { ResultRow } from "./queries";
import { LEVEL_LABEL, type Inventory } from "./types";

/** Istruzioni specifiche per tipo di controllo: dove guardare e come verificare che sia risolto. */
function hint(key: string): string {
  const p = (s: string) => key === s || key.startsWith(s);
  if (p("deps:tailwind-v3")) return "Migra Tailwind alla v4 seguendo la guida ufficiale di aggiornamento (config CSS-first, plugin PostCSS dedicato). Controlla a vista che gli stili restino identici.";
  if (p("deps:")) return "Aggiorna il pacchetto alla versione indicata. Leggi prima le note di rilascio o la guida di migrazione se salta una major, cambia solo ciò che serve, poi `npm install` e controlla che non ci siano nuovi errori o avvisi.";
  if (p("vuln:off")) return "Gli avvisi Dependabot sono disattivati sul repo: abilitali (impostazioni di sicurezza del repo, oppure `gh api -X PUT repos/<owner>/<repo>/vulnerability-alerts`). Se il tuo accesso non basta, dimmi esattamente cosa devo fare io.";
  if (p("vuln:")) return "Elenca gli avvisi aperti (`gh api repos/<owner>/<repo>/dependabot/alerts`, oppure `npm audit`). Aggiorna i pacchetti vulnerabili alla prima versione corretta; se è una dipendenza indiretta usa `npm audit fix` o gli `overrides`. Ripeti `npm audit` per confermare che gli avvisi siano spariti.";
  if (p("dependabot:prs")) return "Guarda le pull request aperte da Dependabot (`gh pr list`). Per ognuna controlla che build e test passino e uniscila; se è rischiosa o non serve, chiudila spiegandomi perché.";
  if (p("deploy:")) return "Il deploy di produzione non è andato a buon fine. Leggi i log (`vercel inspect <url> --logs --scope papalino93-1895s-projects` o `vercel logs`), trova la causa vera e correggila. Se la causa non è nel codice (impostazioni, autore del commit, piano Vercel), dimmi cosa devo fare io.";
  if (p("site:")) return "Controlla il sito con `curl -I` sull'indirizzo di produzione e leggi i log di runtime su Vercel. Trova perché non risponde come dovrebbe e correggi.";
  if (p("ci:")) return "Leggi l'ultimo run fallito (`gh run list`, poi `gh run view <id> --log-failed`), riproduci l'errore in locale e correggilo.";
  if (p("domain:") || p("ssl:")) return "È un problema di dominio o certificato: controlla la configurazione DNS e lo stato del dominio su Vercel (`vercel domains inspect`, `vercel certs ls`). Se serve un'azione sul registrar, dimmi i passi esatti.";
  if (p("expiry:orphan:")) return "La variabile non esiste più su Vercel ma nel cruscotto c'è ancora la sua scadenza. Controlla con `vercel env ls` (solo i nomi) se è stata rinominata o tolta, e dimmi se posso eliminare la scadenza dalla pagina Scadenze del cruscotto. Non modificare il progetto.";
  if (p("expiry:new:")) return "Non è un guasto: il cruscotto chiede se questa chiave ha una scadenza. Dal nome capisci di che servizio è e spiegami dove vedere se scade e quando; la data la inserisco io nella pagina Scadenze. Non modificare il progetto e non leggere il valore della chiave.";
  if (p("notice:")) return "È un promemoria, non un guasto: spiegami cosa controllare e dove, senza modificare nessun progetto.";
  if (p("meta:not-next")) return "Il progetto non usa Next.js: se è voluto non c'è nulla da correggere, dimmelo e lo silenzio nel cruscotto. Non migrarlo di tua iniziativa.";
  if (p("check-error:")) return "Non è un problema del progetto: è il cruscotto (repo papalino93/cruscotto, controlli in `src/checks`) che non è riuscito a eseguire questo controllo. Capisci dal messaggio se è un intoppo passeggero o un errore del cruscotto; nel secondo caso correggi lì.";
  if (p("expiry:")) return "È un problema di scadenza di una chiave, non di codice. Non modificare il progetto e non leggere il valore della chiave: spiegami passo passo dove rinnovarla e come aggiornarla su Vercel (`vercel env`), poi come aggiornare la data nel cruscotto, pagina Scadenze.";
  if (p("node:")) return "Allinea la versione di Node: `engines` nel package.json e impostazione Node del progetto su Vercel, su una versione supportata. Verifica con build locale.";
  if (p("config:")) return "Correggi la configurazione del progetto (preset framework in vercel.json, branch di produzione). Verifica che il prossimo deploy parta e arrivi a Ready.";
  if (p("link:repo") || p("unlinked:")) return "Collega il progetto Vercel al repo GitHub giusto (o il repo a un progetto Vercel). Se manca uno dei due, dimmi quale creare o collegare prima di farlo.";
  if (p("watch:slow-build") || p("watch:slow-site")) return "Trova cosa rallenta (dipendenze pesanti, immagini, richieste lente, cache) e proponi la correzione più piccola che dia un miglioramento misurabile. Misura prima e dopo.";
  if (p("watch:")) return "Valuta il problema segnalato e proponi la correzione più semplice. Se è solo una decisione da prendere (archiviare, ignorare), dimmelo invece di cambiare codice.";
  if (p("global:github-token")) return "È il token GitHub del cruscotto stesso: non leggerlo e non sostituirlo. Spiegami come rigenerarlo (sola lettura, fine-grained) e aggiornarlo su Vercel con `vercel env`.";
  return "Indaga la causa, correggila con la modifica più piccola possibile e verifica che il problema sia risolto.";
}

/** Controlli che non si risolvono modificando il codice: Claude deve spiegare cosa fare, non intervenire. */
const REPORT_ONLY = /^(expiry:|notice:|meta:|global:|check-error:|link:repo|unlinked:|domain:|ssl:|watch:(dormant|issues))/;

/** Fermato da Vercel (pausa, limiti, autore non riconosciuto): si sblocca dalle impostazioni, non dal codice. */
const stoppedByVercel = (r: ResultRow) => /^(site:up|deploy:prod)$/.test(r.check_key) && /in pausa su Vercel|bloccato da Vercel/.test(r.title);
const reportOnly = (r: ResultRow) => REPORT_ONLY.test(r.check_key) || stoppedByVercel(r);

function hintFor(r: ResultRow, inv: Inventory | null): string {
  if (stoppedByVercel(r)) return "L'ha fermato Vercel, non il codice. Guarda stato e motivo (`vercel inspect <url> --scope papalino93-1895s-projects`, pagina del progetto) e spiegami perché è successo e i passi esatti per riattivarlo. Non cambiare piano o impostazioni e non rilanciare il deploy senza chiedermelo.";
  const h = hint(r.check_key);
  return inv?.repo ? h.replaceAll("<owner>/<repo>", inv.repo) : h;
}

function context(inv: Inventory | null): string[] {
  const L = ["", "CONTESTO"];
  if (!inv) {
    L.push("- Riguarda l'account (token, repo senza progetto Vercel), non un singolo progetto.");
    L.push("- Il cruscotto è in ~/Desktop/progetti/cruscotto (repo papalino93/cruscotto).");
    return L;
  }
  L.push(inv.repoUrl ?? inv.repo ? `- Repo GitHub: ${inv.repoUrl ?? inv.repo} (account papalino93)` : "- Repo GitHub: nessuno collegato al progetto Vercel");
  L.push(`- Progetto Vercel: ${inv.name} (team papalino93-1895s-projects)`);
  if (inv.prodUrl) L.push(`- Sito: ${inv.prodUrl}`);
  const v = [inv.framework, inv.versions?.next ? `next ${inv.versions.next}` : null, inv.nodeVersion ? `Node ${inv.nodeVersion}` : null].filter(Boolean);
  if (v.length) L.push(`- Stack: ${v.join(", ")}`);
  L.push("- Cartella locale: cercala sotto ~/Desktop/progetti (il nome può differire da quello del progetto); se non c'è, clona il repo lì.");
  return L;
}

function detail(r: ResultRow): string | null {
  if (!r.detail || !Object.keys(r.detail).length) return null;
  const d = JSON.stringify(r.detail);
  return `Dettagli: ${d.length > 600 ? `${d.slice(0, 600)}…` : d}`;
}

const NO_SECRETS = "- Non leggere, stampare né committare mai i valori di segreti o variabili d'ambiente: puoi vedere solo i nomi.";
const BEFORE_PUSH = "- Prima del push esegui `npx tsc --noEmit`, `npm run lint` e `npm run build`: se uno fallisce, mostrami l'errore e non pushare.";
const AUTHOR = "- Commit con autore papalino93 (altrimenti Vercel blocca il deploy).";
const DEPLOYED = "La produzione si aggiorna a ogni push su main: dopo il push controlla che il deploy arrivi a Ready e che il sito risponda.";

/**
 * Prompt pronto da incollare in Claude Code per risolvere un problema segnalato dal cruscotto.
 * Contiene solo nomi e metadati già visibili nel pannello: mai valori di segreti.
 */
export function buildPrompt(r: ResultRow, inv: Inventory | null): string {
  const L: string[] = [];
  L.push(inv ? `Devo risolvere un problema del progetto "${inv.name}", segnalato dal mio cruscotto.` : "Devo risolvere un problema a livello di account, segnalato dal mio cruscotto.");
  L.push("");
  L.push(`COSA SEGNALA (gravità: ${LEVEL_LABEL[r.level]}): ${r.title}`);
  if (r.action) L.push(`Cosa suggerisce il cruscotto: ${r.action}`);
  L.push(`Codice del controllo: ${r.check_key}`);
  const d = detail(r);
  if (d) L.push(d);
  L.push(...context(inv));

  L.push("", "COSA FARE", hintFor(r, inv));

  L.push("", "REGOLE", NO_SECRETS);
  L.push("- Prima di toccare qualcosa: `git status` e `git pull`, e dimmi in due righe cosa hai trovato e cosa intendi fare.");
  L.push("- Fai la modifica più piccola che risolve il problema. Per un aggiornamento major o una modifica rischiosa lavora su un ramo, controlla l'anteprima Vercel e chiedimi prima di unire in main.");
  L.push(BEFORE_PUSH);
  L.push(`${AUTHOR} ${DEPLOYED}`);
  L.push("- Alla fine dimmi cosa hai cambiato, cosa hai verificato e se resta qualcosa che devo fare io. Per confermare che il cruscotto non segnali più il problema, premo “Aggiorna ora” nella pagina Progetti.");
  return L.join("\n");
}

/**
 * Prompt unico per tutti i problemi aperti di un progetto (già ordinati dal più grave): quelli nel codice da
 * correggere, gli altri da spiegare. Le istruzioni comuni a più voci (es. gli aggiornamenti) compaiono una volta sola.
 */
export function buildProjectPrompt(open: ResultRow[], inv: Inventory, muted: ResultRow[] = []): string {
  const fix = open.filter((r) => !reportOnly(r));
  const report = open.filter(reportOnly);
  const numbered = [...fix, ...report].map((r, i) => ({ r, n: i + 1 }));
  const list = (rs: ResultRow[]) =>
    numbered.filter((x) => rs.includes(x.r)).flatMap(({ r, n }) => {
      const d = /^(deploy|site):/.test(r.check_key) ? detail(r) : null;
      return [`${n}. [${LEVEL_LABEL[r.level]}] ${r.title}  (${r.check_key})`, ...(r.action ? [`   Suggerimento: ${r.action}`] : []), ...(d ? [`   ${d}`] : [])];
    });

  const L: string[] = [];
  L.push(open.length === 1 ? `Il mio cruscotto segnala un problema aperto sul progetto "${inv.name}".` : `Il mio cruscotto segnala ${open.length} problemi aperti sul progetto "${inv.name}", qui sotto divisi per tipo e ordinati dal più grave.`);
  L.push(fix.length && report.length ? "Correggi quelli che si risolvono nel codice e segnalami, senza intervenire, quelli che richiedono me." : fix.length ? "Correggi quelli che si risolvono nel codice; se scopri che uno richiede me, segnalamelo." : "Non si risolvono modificando il codice: spiegami cosa devo fare, senza intervenire.");
  L.push(...context(inv));
  if (fix.length) L.push("", "DA CORREGGERE", ...list(fix));
  if (report.length) L.push("", "DA SEGNALARMI (non modificare nulla)", ...list(report));
  if (muted.length) L.push("", "GIÀ SILENZIATI DA ME, non occupartene", ...muted.map((r) => `- ${r.title}`));

  const hints = new Map<string, number[]>();
  for (const { r, n } of numbered) {
    const h = hintFor(r, inv);
    hints.set(h, [...(hints.get(h) ?? []), n]);
  }
  L.push("", "COME AFFRONTARLI", ...[...hints].map(([h, ns]) => `- ${ns.length > 1 ? "Punti" : "Punto"} ${ns.join(", ")}: ${h}`));

  L.push("", "COME LAVORARE");
  if (fix.length) {
    L.push("- Comincia con `git status` e `git pull`. Se ci sono modifiche non salvate, fermati e dimmelo. Verifica che ogni problema esista ancora: i dati del cruscotto possono avere qualche ora.");
    L.push("- Prima di modificare, dammi un piano breve: cosa correggi, in che ordine, cosa mi segnali. Se più punti hanno la stessa causa (per esempio un solo aggiornamento chiude più vulnerabilità) trattali insieme.");
    L.push("- Lavora su un ramo nuovo, con un commit per ogni correzione, facendo le modifiche più piccole possibili. Fai gli aggiornamenti major uno alla volta, verificando dopo ognuno.");
    L.push("- Se un punto è rischioso, non si risolve o richiede una mia decisione, non forzarlo: lascialo com'era, segnalamelo e passa al successivo.");
    L.push(NO_SECRETS, BEFORE_PUSH, AUTHOR);
    L.push(`- Fai push del ramo, controlla l'anteprima Vercel e chiedimi conferma prima di unire in main. ${DEPLOYED}`);
  } else {
    L.push("- Puoi leggere il progetto e lo stato su Vercel e GitHub per darmi indicazioni precise, ma non modificare nulla.", NO_SECRETS);
  }

  L.push("", "ALLA FINE", "Fammi un riepilogo numerato come sopra, con tre gruppi:");
  if (fix.length) L.push("- Corretti: cosa hai cambiato e come hai verificato.", "- Non corretti: perché, e cosa consigli.");
  else L.push("- Già a posto: quelli che non esistono più.", "- Da decidere: dove serve una mia scelta, con il tuo consiglio.");
  L.push("- Tocca a me: i passi esatti da fare, uno per uno, con i link.");
  L.push("Poi premo “Aggiorna ora” nel cruscotto per confermare.");
  return L.join("\n");
}
