// Vercel Web Analytics (API pubblica, sola lettura): visitatori, visualizzazioni e classifiche degli ultimi 30 giorni.
// Documentazione: https://vercel.com/docs/analytics/web-analytics-api
import type { Analytics, AnalyticsRow } from "./types";
import type { VProject } from "./vercel";

const BASE = "https://api.vercel.com/v1/query/web-analytics/visits";
const DAYS = 30;
/** Gli analytics cambiano lentamente: nel giro ogni 30 minuti si rileggono al massimo ogni 3 ore. */
export const ANALYTICS_TTL_MS = 3 * 3600_000;

type Raw = Record<string, string | number> & { pageviews?: number; visitors?: number; timestamp?: string };

async function aget(path: "count" | "aggregate", params: Record<string, string>): Promise<{ data: Raw[] | Raw }> {
  const u = new URL(`${BASE}/${path}`);
  const team = process.env.VERCEL_TEAM_ID;
  if (team) u.searchParams.set("teamId", team);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { Authorization: `Bearer ${process.env.VERCEL_TOKEN}` }, cache: "no-store" });
  if (!r.ok) {
    const body = (await r.json().catch(() => null)) as { error?: { code?: string } } | null;
    throw new Error(body?.error?.code ?? `Web Analytics → ${r.status}`);
  }
  return r.json();
}

const day = (d: Date) => d.toISOString().slice(0, 10);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function rows(data: Raw[] | Raw, dim: string): AnalyticsRow[] {
  return (Array.isArray(data) ? data : []).map((r) => ({ name: String(r[dim] ?? ""), pageviews: num(r.pageviews), visitors: num(r.visitors) }));
}

export function analyticsEnabled(p: VProject): boolean {
  return !!p.webAnalytics?.enabledAt;
}

/** Legge gli analytics di un progetto. Non lancia mai: un errore finisce in `error`. */
export async function fetchAnalytics(p: VProject, now = new Date()): Promise<Analytics> {
  if (!analyticsEnabled(p)) return { enabled: false, fetchedAt: now.getTime() };
  const until = day(now);
  const since = day(new Date(now.getTime() - (DAYS - 1) * 86_400_000));
  const base = { projectId: p.id, since, until };
  try {
    const [life, env, daily, pages, refs, countries, devices] = await Promise.all([
      aget("count", { projectId: p.id }),
      aget("aggregate", { ...base, by: "environment" }),
      aget("aggregate", { ...base, by: "day" }),
      aget("aggregate", { ...base, by: "requestPath", limit: "8" }),
      aget("aggregate", { ...base, by: "referrerHostname", limit: "6" }),
      aget("aggregate", { ...base, by: "country", limit: "6" }),
      aget("aggregate", { ...base, by: "deviceType", limit: "4" }),
    ]);
    // Giorni senza visite: l'API li omette, qui diventano zero (così il grafico ha sempre 30 colonne).
    const byDay = new Map((Array.isArray(daily.data) ? daily.data : []).map((r) => [String(r.timestamp ?? "").slice(0, 10), r]));
    const days = Array.from({ length: DAYS }, (_, i) => day(new Date(new Date(`${since}T00:00:00Z`).getTime() + i * 86_400_000)));
    const prod = rows(env.data, "environment").find((r) => r.name === "production") ?? { pageviews: 0, visitors: 0 };
    const lt = Array.isArray(life.data) ? {} : life.data;
    return {
      enabled: true,
      fetchedAt: now.getTime(),
      error: null,
      since,
      until,
      period: { pageviews: prod.pageviews, visitors: prod.visitors },
      lifetime: { pageviews: num(lt.pageviews), visitors: num(lt.visitors) },
      daily: days.map((d) => ({ day: d, pageviews: num(byDay.get(d)?.pageviews), visitors: num(byDay.get(d)?.visitors) })),
      pages: rows(pages.data, "requestPath"),
      referrers: rows(refs.data, "referrerHostname"),
      countries: rows(countries.data, "country"),
      devices: rows(devices.data, "deviceType"),
    };
  } catch (e) {
    return { enabled: true, fetchedAt: now.getTime(), error: e instanceof Error ? e.message : String(e) };
  }
}
