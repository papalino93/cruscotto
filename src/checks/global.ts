import type { RunShared } from "@/lib/context";
import { getFileRaw, ghState, hasGithubToken, listOwnerRepos } from "@/lib/github";
import { q } from "@/lib/db";
import { EXP_COLUMNS, evalRow } from "@/lib/expiry";
import { listAccountDomains, listTokens } from "@/lib/vercel";
import type { ExpRow } from "@/lib/context";
import { pool } from "@/lib/util";
import type { VProject } from "@/lib/vercel";
import type { CheckResult } from "@/lib/types";

export interface GlobalCtx {
  shared: RunShared;
  projects: VProject[];
}

/** Controlli che non appartengono a un singolo progetto. */
type Auto = Pick<ExpRow, "ref" | "kind" | "service" | "expires_on" | "renew_url" | "note">;

/** `read` = prefissi dei riferimenti letti davvero in questo giro: solo lì una voce assente vuol dire "non c'è più". */
async function syncAuto(autos: Auto[], read: string[], now: Date): Promise<ExpRow[]> {
  for (const a of autos) {
    await q(
      `INSERT INTO expirations (source, ref, kind, service, expires_on, renew_url, note, updated_at)
       VALUES ('auto', $1, $2, $3, $4::date, $5, $6, now())
       ON CONFLICT (source, ref) DO UPDATE SET kind = $2, service = $3, expires_on = $4::date, renew_url = $5, note = $6, updated_at = now()`,
      [a.ref, a.kind, a.service, a.expires_on, a.renew_url, a.note],
    );
  }
  // Le scadenze automatiche non più presenti (token eliminato, dominio rimosso) spariscono.
  await q(`DELETE FROM expirations WHERE source = 'auto' AND updated_at < $1 AND EXISTS (SELECT 1 FROM unnest($2::text[]) AS x(pre) WHERE starts_with(ref, pre))`, [now.toISOString(), read]);
  return q<ExpRow>(`SELECT ${EXP_COLUMNS} FROM expirations WHERE source = 'auto'`);
}

/** Scadenze lette in automatico (token GitHub/Vercel, domini comprati su Vercel) + quelle globali inserite a mano. */
async function expiryChecks(g: GlobalCtx): Promise<CheckResult[]> {
  const autos: Auto[] = [];
  const read: string[] = hasGithubToken() ? [] : ["github-token"];
  if (ghState.tokenExpiry) {
    autos.push({
      ref: "github-token", kind: "token", service: "GitHub (token del cruscotto)",
      expires_on: ghState.tokenExpiry.slice(0, 10),
      renew_url: "https://github.com/settings/personal-access-tokens",
      note: "Rigenera il token fine-grained (sola lettura) e aggiorna GITHUB_TOKEN su Vercel.",
    });
  }
  try {
    const tokens = await listTokens();
    read.push("vercel-token:");
    for (const t of tokens) {
      if (!t.expiresAt) continue;
      autos.push({
        ref: `vercel-token:${t.id}`, kind: "token", service: `Vercel (token "${t.name}")`,
        expires_on: new Date(t.expiresAt).toISOString().slice(0, 10),
        renew_url: "https://vercel.com/account/tokens",
        note: t.name === "cruscotto" ? "Crea un nuovo token e aggiorna VERCEL_TOKEN del cruscotto." : "Rigenera il token se lo usi ancora.",
      });
    }
  } catch {
    /* elenco token non leggibile con questo token: nessun esito */
  }
  try {
    const domains = await listAccountDomains();
    read.push("domain:");
    for (const d of domains) {
      if (!d.boughtAt || !d.expiresAt) continue;
      autos.push({
        ref: `domain:${d.name}`, kind: "dominio", service: `Dominio ${d.name}`,
        expires_on: new Date(d.expiresAt).toISOString().slice(0, 10),
        renew_url: "https://vercel.com/account/domains",
        note: d.renew ? "Rinnovo automatico attivo: controlla che la carta sia valida." : "Rinnovo automatico spento: rinnova a mano.",
      });
    }
  } catch {
    /* domini non leggibili */
  }
  const autoRows = await syncAuto(autos, read, g.shared.now);
  const manualGlobal = g.shared.expirations.filter((r) => r.source === "manual" && r.project_id === null && r.project_name === null);
  return [...autoRows, ...manualGlobal].map((r) => evalRow(r, g.shared.now)).filter((x): x is CheckResult => !!x);
}

/** Le chiavi Brevo scadono prima se restano 90 giorni senza utilizzo: non è misurabile, quindi un promemoria fisso. */
function brevoNotice(): CheckResult {
  return {
    key: "notice:brevo-inactivity", level: "blue", rank: 0,
    title: "Chiavi Brevo: scadono prima se restano 90 giorni senza utilizzo",
    action: "Il cruscotto non può misurare l'uso. Controlla ogni tanto su Brevo (Logs) che ogni chiave abbia inviato qualcosa negli ultimi 90 giorni, soprattutto per i progetti che mandano poche email.",
    link: "https://app.brevo.com/settings/keys/api",
  };
}

export async function run(g: GlobalCtx): Promise<CheckResult[]> {
  const out: CheckResult[] = [brevoNotice()];

  if (!hasGithubToken()) {
    return [...out, ...(await expiryChecks(g)), {
      key: "global:github-token", level: "red", rank: 2,
      title: "Token GitHub del cruscotto mancante",
      action: "Crea un token fine-grained di sola lettura e salvalo come GITHUB_TOKEN su Vercel: senza, i controlli GitHub sono spenti.",
      link: "https://github.com/settings/personal-access-tokens/new",
    }];
  }

  const repos = await listOwnerRepos();
  if (!repos.ok) {
    out.push({
      key: "global:github-token", level: "red", rank: 3,
      title: `Token GitHub non valido o scaduto (${repos.message})`,
      action: "Rigenera il token fine-grained (sola lettura) e aggiorna GITHUB_TOKEN su Vercel.",
      link: "https://github.com/settings/personal-access-tokens",
    });
    out.push(...(await expiryChecks(g)));
    return out;
  }
  out.push({ key: "global:github-token", level: "green", title: "Token GitHub valido" });

  // Repo papalino93 con Next.js ma senza progetto Vercel.
  const linked = new Set(g.projects.filter((p) => p.link?.repo).map((p) => `${p.link!.org}/${p.link!.repo}`.toLowerCase()));
  const candidates = repos.data.filter((r) => !r.fork && !r.archived && !linked.has(r.full_name.toLowerCase()));
  const found = await pool(candidates, 5, async (r) => {
    const [owner, name] = r.full_name.split("/");
    const f = await getFileRaw(owner, name, "package.json");
    if (!f.ok) return null;
    try {
      const j = JSON.parse(f.data) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      return j.dependencies?.next || j.devDependencies?.next ? r : null;
    } catch {
      return null;
    }
  });
  for (const r of found) {
    if (!r) continue;
    out.push({
      key: `unlinked:${r.name}`, level: "red", rank: 1,
      title: `Repo ${r.full_name} (Next.js) senza progetto Vercel`,
      action: "Importalo su Vercel (vercel link / Add New Project) oppure archivia il repo se non serve più.",
      link: r.html_url,
    });
  }
  if (!found.some(Boolean)) out.push({ key: "unlinked:none", level: "green", title: "Ogni repo Next.js ha un progetto Vercel" });
  out.push(...(await expiryChecks(g)));
  return out;
}
