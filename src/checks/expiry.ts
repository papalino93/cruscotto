import type { Ctx, ExpRow } from "@/lib/context";
import type { CheckResult } from "@/lib/types";
import { evalRow } from "@/lib/expiry";
import { nonScadeDiSuo } from "@/lib/services";

/**
 * 🗓️ Scadenze di chiavi/token/domini del progetto. Legge SOLO i nomi delle variabili da Vercel
 * e li incrocia con le scadenze registrate a mano nel database.
 */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe) return [];
  const rows = ctx.shared.expirations.filter((r) => r.project_id === ctx.p.id || (r.project_id === null && r.project_name === ctx.p.name));
  const envs = await ctx.envs();
  const out: CheckResult[] = [];
  const scadenze = `/scadenze?progetto=${encodeURIComponent(ctx.p.name)}`;
  const byVar = new Map<string, ExpRow>();
  for (const r of rows) if (r.env_var) byVar.set(r.env_var, r);

  for (const e of envs) {
    const row = byVar.get(e.key);
    if (!row) {
      if (nonScadeDiSuo(e.key)) continue;
      out.push({
        key: `expiry:new:${e.key}`, level: "blue", rank: 0,
        title: `Nuova chiave ${e.key}: scade?`,
        action: `Indica la data di scadenza o segna "non scade" (nuova chiave su ${ctx.p.name}).`,
        link: scadenze,
      });
      continue;
    }
    if (!row.never && row.expires_on && row.env_updated_at && e.updatedAt > new Date(row.env_updated_at).getTime() + 60_000) {
      out.push({
        key: `expiry:rotated:${e.key}`, level: "yellow", rank: 1,
        title: `${e.key} è stata cambiata su Vercel`,
        action: "La chiave è stata cambiata: aggiorna la scadenza.",
        link: scadenze,
      });
    }
  }

  for (const r of rows) {
    if (r.env_var && !envs.some((e) => e.key === r.env_var)) {
      out.push({
        key: `expiry:orphan:${r.env_var}`, level: "blue", rank: 0,
        title: `Scadenza orfana: ${r.env_var} non esiste più su Vercel`,
        action: "Rimuovo la scadenza? (lo fai dalla pagina Scadenze).",
        link: scadenze,
      });
      continue;
    }
    const res = evalRow(r, ctx.now);
    if (res) out.push(res);
  }
  return out;
}
