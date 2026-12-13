import Link from "next/link";
import { getOverview, type ProjectView } from "@/lib/queries";
import type { Analytics } from "@/lib/types";
import { Card, Empty, ExtButton, PageHeader, SectionTitle, StatusIcon, projectHref } from "@/components/ui";
import { DailyChart } from "@/components/DailyChart";
import { MiniBars, RankList, Trend } from "@/components/AnalyticsParts";
import { countryName, fmtN, pageName, referrerName, weekTrend } from "@/lib/analytics-format";
import { ago } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

type WithA = ProjectView & { a: Analytics };

export default async function AnalyticsPage() {
  const o = await getOverview();
  const projects = o.projects.filter((p) => p.id.startsWith("prj_"));
  // Con dati (anche se l'ultima lettura è fallita: si mostrano quelli buoni precedenti, segnalati come non aggiornati).
  const withData = projects.filter((p): p is WithA => !!p.inv.analytics?.enabled && !!p.inv.analytics.daily).map((p) => ({ ...p, a: p.inv.analytics! }));
  const stale = withData.filter((p) => p.a.error);
  const failed = projects.filter((p) => p.inv.analytics?.enabled && p.inv.analytics.error && !p.inv.analytics.daily);
  const disabled = projects.filter((p) => p.inv.analytics && !p.inv.analytics.enabled);
  const unknown = projects.filter((p) => !p.inv.analytics); // snapshot precedente agli analytics

  const sorted = [...withData].sort((x, y) => (y.a.period?.visitors ?? 0) - (x.a.period?.visitors ?? 0) || x.inv.name.localeCompare(y.inv.name));
  const totVisitors = withData.reduce((s, p) => s + (p.a.period?.visitors ?? 0), 0);
  const totViews = withData.reduce((s, p) => s + (p.a.period?.pageviews ?? 0), 0);
  // Andamento complessivo: somma per data. I siti con dati non aggiornati possono avere finestre diverse:
  // si tiene la finestra di 30 giorni più recente.
  const byDay = new Map<string, { day: string; pageviews: number; visitors: number }>();
  for (const p of withData)
    for (const d of p.a.daily ?? []) {
      const cur = byDay.get(d.day) ?? { day: d.day, pageviews: 0, visitors: 0 };
      cur.pageviews += d.pageviews;
      cur.visitors += d.visitors;
      byDay.set(d.day, cur);
    }
  const days = [...byDay.values()].sort((x, y) => x.day.localeCompare(y.day)).slice(-30);
  const fetched = Math.max(0, ...withData.filter((p) => !p.a.error).map((p) => p.a.fetchedAt));
  const allRefs = merge(withData.flatMap((p) => p.a.referrers ?? []));
  const allCountries = merge(withData.flatMap((p) => p.a.countries ?? []));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Analytics"
        subtitle={withData.length ? <>Ultimi 30 giorni, da Vercel Web Analytics{fetched > 0 && <> · dati letti {ago(fetched)}</>}</> : "Visite dei siti, da Vercel Web Analytics"}
      />

      {withData.length === 0 ? (
        <Empty icon={null}>
          <p className="text-base text-fg">Ancora nessun dato di analytics</p>
          <p>{unknown.length ? "I dati arrivano con il prossimo controllo: premi “Aggiorna ora” nella pagina Progetti." : "Nessun sito ha Web Analytics attivo. Vedi sotto come attivarlo."}</p>
        </Empty>
      ) : (
        <>
          <section aria-label="Totali" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
            <Stat label="Visitatori" value={fmtN(totVisitors)} hint="somma dei siti, 30 giorni" />
            <Stat label="Visualizzazioni" value={fmtN(totViews)} hint="pagine viste, 30 giorni" />
            <Stat label="Siti misurati" value={`${withData.length} su ${projects.length}`} hint={disabled.length ? `${disabled.length} senza analytics` : "tutti"} className="col-span-2 sm:col-span-1" />
          </section>

          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Tutti i siti, giorno per giorno</h2>
            <DailyChart days={days} label="Tutti i siti" />
          </Card>

          <section>
            <SectionTitle count={sorted.length}>Per sito</SectionTitle>
            {stale.length > 0 && (
              <p className="mb-3 flex items-start gap-2 text-xs text-muted">
                <StatusIcon level="yellow" className="mt-px h-3.5 w-3.5" />
                <span>
                  Dati non aggiornati per {stale.map((p, i) => (
                    <span key={p.id}>{i > 0 && ", "}<Link href={`${projectHref(p.inv.name)}#analytics`} className="text-fg underline decoration-line-strong underline-offset-2 hover:decoration-fg">{p.inv.name}</Link> (di {ago(p.a.fetchedAt)})</span>
                  ))}: l&apos;ultima lettura non è riuscita, riprovo al prossimo controllo.
                </span>
              </p>
            )}
            {/* Telefono: una card per sito */}
            <ul className="flex flex-col gap-3 md:hidden">
              {sorted.map((p) => {
                const t = weekTrend(p.a);
                const top = p.a.pages?.find((r) => r.name !== "Others");
                return (
                  <Card as="li" key={p.id} className="relative p-4">
                    <div className="flex items-center justify-between gap-3">
                      <Link href={`${projectHref(p.inv.name)}#analytics`} className="truncate font-semibold text-fg after:absolute after:inset-0 hover:underline">{p.inv.name}</Link>
                      <Trend pct={t?.pct} />
                    </div>
                    <div className="mt-2 flex items-end justify-between gap-3">
                      <p className="text-sm text-muted">
                        <span className="text-lg font-semibold tabular-nums text-fg">{fmtN(p.a.period?.visitors ?? 0)}</span> visitatori
                        <span className="block text-xs text-faint">{fmtN(p.a.period?.pageviews ?? 0)} visualizzazioni{top ? ` · più vista ${pageName(top.name)}` : ""}</span>
                      </p>
                      <MiniBars values={(p.a.daily ?? []).map((d) => d.visitors)} label={`Visitatori per giorno di ${p.inv.name}`} />
                    </div>
                  </Card>
                );
              })}
            </ul>
            {/* Tablet e computer: tabella */}
            <Card className="scroll-thin hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="text-xs text-faint">
                  <tr className="border-b border-line">
                    <th scope="col" className="px-4 py-3 text-left font-medium">Sito</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">Visitatori</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium">Visualizzazioni</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium" title="Visualizzazioni: ultimi 7 giorni completi rispetto ai 7 precedenti">7 giorni</th>
                    <th scope="col" className="px-3 py-3 text-left font-medium">Andamento</th>
                    <th scope="col" className="px-4 py-3 text-left font-medium">Pagina più vista</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((p) => {
                    const t = weekTrend(p.a);
                    const top = p.a.pages?.find((r) => r.name !== "Others");
                    return (
                      <tr key={p.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                        <th scope="row" className="px-4 py-3 text-left font-medium">
                          <Link href={`${projectHref(p.inv.name)}#analytics`} className="text-fg hover:underline">{p.inv.name}</Link>
                        </th>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-fg">{fmtN(p.a.period?.visitors ?? 0)}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-muted">{fmtN(p.a.period?.pageviews ?? 0)}</td>
                        <td className="px-3 py-3 text-right"><Trend pct={t?.pct} /></td>
                        <td className="px-3 py-3"><MiniBars values={(p.a.daily ?? []).map((d) => d.visitors)} label={`Visitatori per giorno di ${p.inv.name}`} /></td>
                        <td className="max-w-56 truncate px-4 py-3 font-mono text-xs text-muted">{top ? pageName(top.name) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <Card className="p-4"><RankList title="Da dove arrivano (tutti i siti)" rows={allRefs} name={referrerName} /></Card>
            <Card className="p-4"><RankList title="Paesi (tutti i siti)" rows={allCountries} name={countryName} /></Card>
          </section>
          <p className="-mt-4 text-xs text-faint">Nelle classifiche complessive i visitatori sono sommati sito per sito: chi visita due siti conta due volte.</p>
        </>
      )}

      {failed.length > 0 && (
        <section>
          <SectionTitle count={failed.length}>Non leggibili ora</SectionTitle>
          <Card>
            <ul className="divide-y divide-line">
              {failed.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <Link href={projectHref(p.inv.name)} className="font-medium text-fg hover:underline">{p.inv.name}</Link>
                  <span className="font-mono text-xs text-faint">{p.inv.analytics?.error}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {disabled.length > 0 && (
        <section>
          <SectionTitle count={disabled.length}>Senza analytics</SectionTitle>
          <Card className="p-4">
            <p className="text-sm text-muted">
              Per misurare un sito: su Vercel apri il progetto → <span className="text-fg">Analytics</span> → <span className="text-fg">Enable</span>, poi nel codice aggiungi il pacchetto <code className="rounded bg-surface-3 px-1 font-mono text-xs text-fg">@vercel/analytics</code> e il componente <code className="rounded bg-surface-3 px-1 font-mono text-xs text-fg">&lt;Analytics /&gt;</code> nel layout. I dati compaiono qui dal controllo successivo.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {disabled.map((p) => (
                <li key={p.id}>
                  <ExtButton href={`${p.inv.vercelUrl}/analytics`}>{p.inv.name}</ExtButton>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, hint, className = "" }: { label: string; value: string; hint: string; className?: string }) {
  return (
    <div className={`bg-surface p-4 ${className}`}>
      <span className="text-xs font-medium text-muted">{label}</span>
      <span className="mt-1 block font-display text-3xl font-bold tabular-nums text-fg">{value}</span>
      <span className="text-xs text-faint">{hint}</span>
    </div>
  );
}

/** Unisce le classifiche di più siti per nome (somma). */
function merge(rows: { name: string; pageviews: number; visitors: number }[]) {
  const m = new Map<string, { name: string; pageviews: number; visitors: number }>();
  for (const r of rows) {
    const cur = m.get(r.name) ?? { name: r.name, pageviews: 0, visitors: 0 };
    cur.pageviews += r.pageviews;
    cur.visitors += r.visitors;
    m.set(r.name, cur);
  }
  return [...m.values()];
}
