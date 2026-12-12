// Formattazione degli analytics, condivisa tra pagine server e grafici client.
import type { Analytics, AnalyticsRow } from "./types";

// "always": in italiano il separatore delle migliaia altrimenti manca sotto le 5 cifre (9954 → 9.954).
const nf = new Intl.NumberFormat("it-IT", { useGrouping: "always" });
export const fmtN = (n: number) => nf.format(n);

/** 1.234 → "1,2k" per gli spazi stretti. */
export function fmtShort(n: number): string {
  if (n < 1000) return nf.format(n);
  if (n < 1_000_000) return `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: n < 10_000 ? 1 : 0 }).format(n / 1000)}k`;
  return `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n / 1_000_000)} mln`;
}

/** "2026-12-03" → "3 dic" (la data è un giorno UTC: si formatta in UTC). */
export function fmtDay(d: string, withWeekday = false): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("it-IT", { timeZone: "UTC", day: "numeric", month: "short", ...(withWeekday ? { weekday: "short" } : {}) });
}

let regions: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  if (code === "Others") return "Altri paesi";
  if (!code) return "Sconosciuto";
  try {
    regions ??= new Intl.DisplayNames(["it"], { type: "region" });
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

export function deviceName(d: string): string {
  return ({ desktop: "Computer", mobile: "Telefono", tablet: "Tablet" } as Record<string, string>)[d] ?? (d === "Others" ? "Altri" : d || "Sconosciuto");
}

export function referrerName(r: string): string {
  if (r === "Others") return "Altri siti";
  return r || "Diretto o sconosciuto";
}

export function pageName(p: string): string {
  return p === "Others" ? "Altre pagine" : p || "/";
}

/** Le righe "Others" dell'API vanno in fondo, qualunque sia il loro valore. */
export function ranked(rows: AnalyticsRow[] | undefined): AnalyticsRow[] {
  const list = [...(rows ?? [])].sort((a, b) => b.visitors - a.visitors || b.pageviews - a.pageviews);
  return [...list.filter((r) => r.name !== "Others"), ...list.filter((r) => r.name === "Others")];
}

/**
 * Ultimi 7 giorni completi (fino a ieri) contro i 7 precedenti (visualizzazioni). `pct` è null se non c'è un confronto sensato:
 * con meno di 20 visualizzazioni nelle due settimane la percentuale sarebbe solo rumore (3 → 0 = "-100%").
 */
export function weekTrend(a: Analytics | null | undefined): { last: number; prev: number; pct: number | null } | null {
  const d = a?.daily;
  // Solo giorni completi: l'ultimo (oggi) è parziale e falserebbe il confronto.
  if (!d || d.length < 15) return null;
  const sum = (xs: typeof d) => xs.reduce((s, x) => s + x.pageviews, 0);
  const last = sum(d.slice(-8, -1));
  const prev = sum(d.slice(-15, -8));
  return { last, prev, pct: prev > 0 && last + prev >= 20 ? Math.round(((last - prev) / prev) * 100) : null };
}
