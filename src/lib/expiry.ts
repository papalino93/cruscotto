import type { ExpRow } from "./context";
import type { CheckResult } from "./types";

export const EXP_COLUMNS = `id, source, ref, project_id, project_name, kind, service, env_var,
  expires_on::text AS expires_on, never, renew_url, note, env_updated_at::text AS env_updated_at, status`;

export function daysLeft(expiresOn: string, now = new Date()): number {
  const end = new Date(`${expiresOn}T23:59:59Z`).getTime();
  return Math.floor((end - now.getTime()) / 86_400_000);
}

/** Soglie: 🔵 a 60 giorni · 🟡 a 30 · 🔴 a 7 giorni e quando è scaduto. */
export function levelForDays(days: number): "red" | "yellow" | "blue" | null {
  if (days <= 7) return "red";
  if (days <= 30) return "yellow";
  if (days <= 60) return "blue";
  return null;
}

export function describeRow(r: ExpRow): string {
  const parts = [r.service, r.env_var && `\`${r.env_var}\``, r.kind].filter(Boolean);
  return parts.join(" · ") || "Scadenza";
}

/** Esito per una scadenza con data; null se è lontana (verde) o non ha data. */
export function evalRow(r: ExpRow, now = new Date()): CheckResult | null {
  // Stato noto: una chiave disattivata è un problema ADESSO, non una scadenza futura.
  if (r.status === "disattivata") {
    return { key: `expiry:${r.source}:${r.ref}`, level: "red", rank: 3, title: `${[r.service, r.env_var].filter(Boolean).join(" · ")} è DISATTIVATA: le funzioni che la usano non partono`, action: r.note ?? "Riattiva la chiave o creane una nuova e aggiorna la variabile su Vercel.", link: r.renew_url ?? undefined };
  }
  if (r.status === "da-verificare") {
    return { key: `expiry:${r.source}:${r.ref}`, level: "yellow", rank: 1, title: `${[r.service, r.env_var].filter(Boolean).join(" · ")}: la chiave potrebbe non esistere più`, action: r.note ?? "Verifica che la chiave esista ancora e funzioni.", link: r.renew_url ?? undefined };
  }
  if (r.never || !r.expires_on) return null;
  const d = daysLeft(r.expires_on, now);
  const lvl = levelForDays(d);
  if (!lvl) return null;
  const when = d === -1 ? "scaduta ieri" : d < 0 ? `scaduta da ${-d} giorni` : d === 0 ? "scade oggi" : d === 1 ? "scade domani" : `scade tra ${d} giorni (${r.expires_on})`;
  return {
    key: `expiry:${r.source}:${r.ref}`,
    level: lvl,
    rank: d < 0 ? 5 : Math.max(0, 4 - Math.floor(d / 15)),
    title: `${describeRow(r)} ${when}`,
    action: r.note ? `${r.note}` : "Rinnova o ruota la chiave, poi aggiorna la scadenza.",
    link: r.renew_url ?? undefined,
    detail: { expiresOn: r.expires_on, days: d },
  };
}
