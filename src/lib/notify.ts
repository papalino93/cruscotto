// Avvisi Telegram. Regola: si notifica solo il CAMBIAMENTO (mai lo stesso avviso due volte).
// Il registro `notifications_sent` tiene i rossi già segnalati e ancora aperti.
import { q } from "./db";
import { getOverview, type ResultRow } from "./queries";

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
