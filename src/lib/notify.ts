// Avvisi Telegram. Regola: si notifica solo il CAMBIAMENTO (mai lo stesso avviso due volte).
// Il registro `notifications_sent` tiene i rossi già segnalati e ancora aperti.
import { q } from "./db";
import { getOverview, type ResultRow } from "./queries";
import type { Inventory } from "./types";

const DASH = () => process.env.CRUSCOTTO_URL ?? "https://cruscotto-psi.vercel.app";

export const telegramConfigured = () => !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function sendTelegram(text: string): Promise<boolean> {
  if (!telegramConfigured()) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: process.env.TELEGRAM_CHAT_ID,
        text: text.length > 3900 ? text.slice(0, 3900) + "…" : text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

const keyOf = (projectId: string | null, key: string) => `${projectId ?? ""}|${key}`;

/**
 * Cosa fare di un avviso rosso già mandato, dato il nuovo giro: "open" resta aperto, "resolved" si annuncia,
 * "silent" si chiude senza messaggio. Un controllo SPARITO dai risultati non è per forza risolto: spesso non si è
 * riusciti a farlo (API lenta, sito giù). Si annuncia solo se manca da due giri e nulla spiega l'assenza.
 */
export function alertOutcome(a: { project_id: string | null; check_key: string }, now: ResultRow[], c: { projectInRun: boolean; redInPreviousRun: boolean; githubDown: boolean }): "open" | "resolved" | "silent" {
  const mine = now.filter((r) => r.project_id === a.project_id);
  const cur = mine.find((r) => r.check_key === a.check_key);
  const has = (key: string, level?: string) => mine.some((r) => r.check_key.startsWith(key) && (!level || r.level === level));
  // Le gravi rimaste sono solo in strumenti di sviluppo (giallo): non è un "risolto" da annunciare.
  if (a.check_key === "vuln:high" && cur && cur.level !== "red" && has("vuln:dev")) return "silent";
  if (cur) return cur.muted ? "silent" : cur.level === "red" ? "open" : "resolved";
  if (a.project_id !== null && !c.projectInRun) return "silent";
  if (has("check-error:")) return "open";
  if (c.githubDown && /^(vuln|ci|unlinked):/.test(a.check_key)) return "open";
  if (a.check_key === "site:empty" && has("site:up", "red")) return "open";
  if (a.check_key.startsWith("vuln:") && has("vuln:off")) return "silent";
  return c.redInPreviousRun ? "open" : "resolved";
}

const DOT: Record<string, string> = { red: "🔴", yellow: "🟡", blue: "🔵" };

/** "Nuovo progetto trovato": link e cose da sistemare, dal più grave (`results` è già in ordine). */
export function newProjectMessage(inv: Pick<Inventory, "name" | "prodUrl" | "repoUrl" | "vercelUrl" | "analytics">, results: ResultRow[]): string {
  const link = (label: string, url: string | null | undefined) => (url ? `<a href="${esc(url).replace(/"/g, "&quot;")}">${label}</a>` : null);
  const open = results.filter((r) => r.level !== "green" && !r.muted);
  // Le chiavi da datare stanno in una riga sola: un progetto nuovo ne ha spesso tante.
  const keys = open.filter((r) => r.check_key.startsWith("expiry:new:")).map((r) => r.check_key.slice("expiry:new:".length));
  const rest = open.filter((r) => !r.check_key.startsWith("expiry:new:"));
  const todo = rest.slice(0, 10).map((r) => `${DOT[r.level]} ${esc(r.title.slice(0, 200))}`);
  if (rest.length > 10) todo.push(`… e ${rest.length === 11 ? "un'altra cosa" : `altre ${rest.length - 10}`}`);
  if (keys.length) todo.push(`🔑 ${keys.length === 1 ? "1 chiave: indica se e quando scade" : `${keys.length} chiavi: indica se e quando scadono`} (${esc(keys.slice(0, 6).join(", "))}${keys.length > 6 ? ", …" : ""})`);
  if (inv.analytics && !inv.analytics.enabled) todo.push("📊 Visite non attive: si accendono su Vercel, sezione Analytics");
  return [
    `🆕 <b>Nuovo progetto trovato: ${esc(inv.name)}</b>`,
    [link("Sito", inv.prodUrl), link("Repo", inv.repoUrl), link("Vercel", inv.vercelUrl)].filter(Boolean).join(" · "),
    todo.length ? `\n<b>Da sistemare</b>\n${todo.join("\n")}` : "\n✅ Tutti i controlli sono a posto.",
    `\n${link("Apri nel cruscotto", `${DASH()}/progetti/${encodeURIComponent(inv.name)}`)}`,
  ].join("\n");
}

interface Args {
  runId: number;
  trigger: string;
  probe: boolean;
  ghTokenExpiry: string | null;
}

export async function afterRun(args: Args): Promise<void> {
  if (!telegramConfigured()) return;
  const o = await getOverview();
  if (!o.run) return;

  const all: (ResultRow & { projectName: string })[] = [
    ...o.projects.flatMap((p) => p.results.map((r) => ({ ...r, projectName: p.inv.name }))),
    ...o.globals.map((r) => ({ ...r, projectName: "Globale" })),
  ];
  const projectsInRun = new Set(o.projects.map((p) => p.id));
  const reds = all.filter((r) => r.level === "red" && !r.muted);

  const open = await q<{ id: number; project_id: string | null; check_key: string; message: string | null }>(
    `SELECT id, project_id, check_key, message FROM notifications_sent WHERE kind = 'alert' AND resolved_at IS NULL`,
  );
  const openKeys = new Set(open.map((a) => keyOf(a.project_id, a.check_key)));

  // 0) Progetti nuovi → un messaggio ciascuno, una volta sola. I loro rossi sono già lì dentro: non si ripetono sotto.
  // Esclusi quelli trovati alla primissima raccolta (cruscotto appena installato). Se Telegram non risponde si riprova per 2 giorni.
  const unseen = await q<{ id: string }>(
    `SELECT p.id FROM projects p
     WHERE p.active AND p.first_seen_at > now() - interval '2 days'
       AND p.first_seen_at > (SELECT min(first_seen_at) FROM projects) + interval '1 hour'
       AND NOT EXISTS (SELECT 1 FROM notifications_sent n WHERE n.kind = 'new-project' AND n.project_id = p.id)
     ORDER BY p.first_seen_at`,
  );
  for (const { id } of unseen) {
    const p = o.projects.find((x) => x.id === id);
    if (!p || !(await sendTelegram(newProjectMessage(p.inv, p.results)))) continue;
    await q(`INSERT INTO notifications_sent (project_id, check_key, kind, message) VALUES ($1, 'new-project', 'new-project', $2)`, [id, p.inv.name]);
    for (const r of p.results) {
      if (r.level !== "red" || r.muted || openKeys.has(keyOf(id, r.check_key))) continue;
      await q(`INSERT INTO notifications_sent (project_id, check_key, kind, level, message) VALUES ($1, $2, 'alert', 'red', $3)`, [id, r.check_key, `${p.inv.name}: ${r.title}`]);
      openKeys.add(keyOf(id, r.check_key));
    }
  }

  // 1) Nuovi rossi → un solo messaggio.
  const fresh = reds.filter((r) => !openKeys.has(keyOf(r.project_id, r.check_key)));
  if (fresh.length) {
    const lines = fresh.slice(0, 12).map((r) => `• <b>${esc(r.projectName)}</b>: ${esc(r.title)}${r.action ? `\n   <i>${esc(r.action.slice(0, 140))}</i>` : ""}`);
    const more = fresh.length > 12 ? `\n… e altri ${fresh.length - 12}` : "";
    const ok = await sendTelegram(`🔴 <b>${fresh.length === 1 ? "Nuovo problema" : `${fresh.length} nuovi problemi`}</b>\n${lines.join("\n")}${more}\n\n<a href="${DASH()}/problemi?livello=red">Apri i problemi</a>`);
    if (ok) {
      for (const r of fresh) {
        await q(`INSERT INTO notifications_sent (project_id, check_key, kind, level, message) VALUES ($1, $2, 'alert', 'red', $3)`, [
          r.project_id,
          r.check_key,
          `${r.projectName}: ${r.title}`,
        ]);
      }
    }
  }

  // 2) Rossi aperti che non lo sono più → "risolto" (o chiusura silenziosa se silenziati/scomparsi).
  const resolved: { id: number; message: string | null }[] = [];
  const silent: number[] = [];
  const before = await q<{ project_id: string | null; check_key: string }>(
    `SELECT project_id, check_key FROM check_results WHERE level = 'red' AND run_id = (SELECT max(id) FROM collect_runs WHERE ok AND id < $1)`,
    [args.runId],
  );
  const redBefore = new Set(before.map((r) => keyOf(r.project_id, r.check_key)));
  const githubDown = o.globals.some((r) => r.check_key === "global:github-token" && r.level === "red");
  for (const a of open) {
    const out = alertOutcome(a, all, { projectInRun: a.project_id !== null && projectsInRun.has(a.project_id), redInPreviousRun: redBefore.has(keyOf(a.project_id, a.check_key)), githubDown });
    if (out === "silent") silent.push(a.id);
    else if (out === "resolved") resolved.push({ id: a.id, message: a.message });
  }
  if (resolved.length) {
    const ok = await sendTelegram(`✅ <b>${resolved.length === 1 ? "Risolto" : `${resolved.length} risolti`}</b>\n${resolved.slice(0, 12).map((r) => `• ${esc(r.message ?? "")}`).join("\n")}`);
    if (ok) await q(`UPDATE notifications_sent SET resolved_at = now() WHERE id = ANY($1::int[])`, [resolved.map((r) => r.id)]);
  }
  if (silent.length) await q(`UPDATE notifications_sent SET resolved_at = now() WHERE id = ANY($1::int[])`, [silent]);
}

/** Riepilogo del mattino: "2 problemi, 5 aggiornamenti, 1 nuovo progetto" + scadenze vicine. */
export async function sendDailySummary(opts: { staleHours: number | null }): Promise<boolean> {
  const o = await getOverview();
  if (!o.run) return false;
  const n = (l: string) => o.actions.filter((a) => a.level === l).length;
  const newProjects = await q<{ name: string }>(`SELECT name FROM projects WHERE first_seen_at > now() - interval '26 hours' AND active AND first_seen_at > (SELECT min(started_at) FROM collect_runs) + interval '1 hour'`);
  const expiring = o.actions.filter((a) => a.check_key.startsWith("expiry:") && !a.check_key.startsWith("expiry:new:")).slice(0, 6);
  const reds = o.actions.filter((a) => a.level === "red").slice(0, 8);

  const parts = [
    `☀️ <b>Cruscotto — riepilogo del mattino</b>`,
    `🔴 ${n("red")} problemi · 🟡 ${n("yellow")} aggiornamenti · 🔵 ${n("blue")} da monitorare`,
    `${o.projects.length} progetti${newProjects.length ? ` · ${newProjects.length} nuovo/i: ${newProjects.map((p) => esc(p.name)).join(", ")}` : ""}`,
  ];
  if (opts.staleHours !== null && opts.staleHours > 3) {
    parts.push(`⚠️ I controlli ogni 30 minuti sembrano fermi: ultima raccolta ${Math.round(opts.staleHours)} ore fa (controlla la GitHub Action).`);
  }
  if (reds.length) parts.push(`\n<b>Da sistemare</b>\n${reds.map((a) => `• <b>${esc(a.projectName)}</b>: ${esc(a.title)}`).join("\n")}`);
  if (expiring.length) parts.push(`\n<b>Scadenze in arrivo</b>\n${expiring.map((a) => `• ${esc(a.title)}`).join("\n")}`);
  parts.push(`\n<a href="${DASH()}/problemi">Apri il cruscotto</a>`);
  const ok = await sendTelegram(parts.join("\n"));
  if (ok) await q(`INSERT INTO notifications_sent (check_key, kind, message) VALUES ('daily', 'daily', $1)`, [`${n("red")}/${n("yellow")}/${n("blue")}`]);
  return ok;
}
