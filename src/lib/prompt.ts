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

/**
 * Prompt pronto da incollare in Claude Code per risolvere un problema segnalato dal cruscotto.
 * Contiene solo nomi e metadati già visibili nel pannello: mai valori di segreti.
 */
export function buildPrompt(r: ResultRow, inv: Inventory | null): string {
  const L: string[] = [];
  const name = inv?.name ?? null;

  L.push(name ? `Devo risolvere un problema del progetto "${name}", segnalato dal mio cruscotto.` : "Devo risolvere un problema a livello di account, segnalato dal mio cruscotto.");
  L.push("");
  L.push(`COSA SEGNALA (gravità: ${LEVEL_LABEL[r.level]}): ${r.title}`);
  if (r.action) L.push(`Cosa suggerisce il cruscotto: ${r.action}`);
  L.push(`Codice del controllo: ${r.check_key}`);
  if (r.detail && Object.keys(r.detail).length) {
    const d = JSON.stringify(r.detail);
    L.push(`Dettagli: ${d.length > 600 ? `${d.slice(0, 600)}…` : d}`);
  }

  L.push("");
  L.push("CONTESTO");
  if (inv) {
    const ctx: string[] = [];
    if (inv.repoUrl ?? inv.repo) ctx.push(`Repo GitHub: ${inv.repoUrl ?? inv.repo} (account papalino93)`);
    else ctx.push("Repo GitHub: nessuno collegato al progetto Vercel");
    ctx.push(`Progetto Vercel: ${inv.name} (team papalino93-1895s-projects)`);
    if (inv.prodUrl) ctx.push(`Sito: ${inv.prodUrl}`);
    const v = [inv.framework, inv.versions?.next ? `next ${inv.versions.next}` : null, inv.nodeVersion ? `Node ${inv.nodeVersion}` : null].filter(Boolean);
    if (v.length) ctx.push(`Stack: ${v.join(", ")}`);
    ctx.push(`Cartella locale: cercala sotto ~/Desktop/progetti (il nome può differire da quello del progetto); se non c'è, clona il repo lì.`);
    for (const c of ctx) L.push(`- ${c}`);
  } else {
    L.push("- Riguarda l'account (token, repo senza progetto Vercel), non un singolo progetto.");
    L.push("- Il cruscotto è in ~/Desktop/progetti/cruscotto (repo papalino93/cruscotto).");
  }

  L.push("");
  L.push("COSA FARE");
  L.push(hint(r.check_key));

  L.push("");
  L.push("REGOLE");
  L.push("- Non leggere, stampare né committare mai i valori di segreti o variabili d'ambiente: puoi vedere solo i nomi.");
  L.push("- Prima di toccare qualcosa: `git status` e `git pull`, e dimmi in due righe cosa hai trovato e cosa intendi fare.");
  L.push("- Fai la modifica più piccola che risolve il problema. Per un aggiornamento major o una modifica rischiosa lavora su un ramo, controlla l'anteprima Vercel e chiedimi prima di unire in main.");
  L.push("- Prima del push esegui `npx tsc --noEmit`, `npm run lint` e `npm run build`: se uno fallisce, mostrami l'errore e non pushare.");
  L.push("- Commit con autore papalino93 (altrimenti Vercel blocca il deploy). La produzione si aggiorna a ogni push su main: dopo il push controlla che il deploy arrivi a Ready e che il sito risponda.");
  L.push("- Alla fine dimmi cosa hai cambiato, cosa hai verificato e se resta qualcosa che devo fare io. Per confermare che il cruscotto non segnali più il problema, premo “Aggiorna ora” nella pagina Progetti.");

  return L.join("\n");
}
