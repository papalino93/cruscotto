import Link from "next/link";
import { notFound } from "next/navigation";
import { getHistory, getProjectByName } from "@/lib/queries";
import { LEVEL_LABEL, type Level } from "@/lib/types";
import { Card, ExtButton, ExtLink, LEVEL_PLURAL, LEVEL_STYLE, PageHeader, SectionTitle, StatusIcon, StatusPill, plural } from "@/components/ui";
import { Bars, Spark, UptimeStrip } from "@/components/Spark";
import { ProblemRow } from "@/components/ProblemRow";
import { ProjectIcon } from "@/components/ProjectIcon";
import { PromptButton } from "@/components/PromptButton";
import { buildProjectPrompt } from "@/lib/prompt";
import { ago, fmtDate, fmtDateTime, fmtMs } from "@/lib/format";
import { DailyChart } from "@/components/DailyChart";
import { RankList, Trend } from "@/components/AnalyticsParts";
import { countryName, deviceName, fmtN, pageName, referrerName, weekTrend } from "@/lib/analytics-format";
import type { Analytics } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  return { title: safeDecode((await params).name) };
}

const OPEN: Level[] = ["red", "yellow", "blue"];

/** Una frase che spiega lo stato del progetto, senza dover leggere la lista. */
function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // sequenza % non valida nell'indirizzo: nessun progetto corrisponderà → "non trovato"
  }
}

function summary(level: Level, counts: Record<Level, number>) {
  const parts = OPEN.filter((l) => counts[l]).map((l) => plural(counts[l], LEVEL_PLURAL[l]));
  if (!parts.length) return "Tutti i controlli sono a posto: non c'è niente da fare su questo progetto.";
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : parts[0];
  const lead = level === "red" ? "Qualcosa è rotto o lo sarà a breve." : level === "yellow" ? "Funziona, ma sta invecchiando." : "Niente di urgente, solo cose da tenere d'occhio.";
  return `${lead} In tutto: ${list}.`;
}

export default async function ProjectPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const p = await getProjectByName(safeDecode(name));
  if (!p) notFound();
  const { metrics, uptime } = await getHistory(p.id);
  const inv = p.inv;

  const open = p.results.filter((r) => r.level !== "green" && !r.muted);
  const ok = p.results.filter((r) => r.level === "green");
  const muted = p.results.filter((r) => r.muted);
  const counts = { red: 0, yellow: 0, blue: 0, green: 0 } as Record<Level, number>;
  for (const r of open) counts[r.level]++;

  const buckets = uptimeBuckets(metrics);
  const resp = metrics.map((m) => m.response_ms).filter((v): v is number => v != null);
  const avg = resp.length ? Math.round(resp.reduce((a, b) => a + b, 0) / resp.length) : null;
  const builds = [...inv.recentBuilds].reverse();
  const okBuilds = builds.filter((b) => b.ms != null && b.state !== "ERROR").map((b) => b.ms!);
  const avgBuild = okBuilds.length ? Math.round(okBuilds.reduce((a, b) => a + b, 0) / okBuilds.length) : null;

  const rows: [string, React.ReactNode][] = [
    ["Sito", inv.prodUrl ? <ExtLink href={inv.prodUrl}>{inv.prodUrl.replace(/^https?:\/\//, "")}</ExtLink> : "—"],
    ["Domini custom", inv.domains.length ? inv.domains.join(", ") : "—"],
    ["Repo", inv.repoUrl ? <ExtLink href={inv.repoUrl}>{inv.repo}</ExtLink> : "—"],
    ["Next · React", <span key="v" className="font-mono text-[13px]">{inv.versions.next?.replace(/^[\^~]/, "") ?? "—"} · {inv.versions.react?.replace(/^[\^~]/, "") ?? "—"}</span>],
    ["Node su Vercel", <span key="n" className="font-mono text-[13px]">{inv.nodeVersion ?? "—"}</span>],
    ["Framework Vercel", inv.framework ?? <span className="text-warn">non impostato</span>],
    ["Ultimo commit", inv.lastCommit ? <span key="c"><span className="text-fg">{inv.lastCommit.message}</span><span className="block text-xs text-faint">{fmtDate(inv.lastCommit.date)} · {ago(inv.lastCommit.date)}</span></span> : "—"],
    ["Ultimo deploy", inv.lastDeploy ? <span key="d"><span className={inv.lastDeploy.state === "ERROR" ? "text-bad" : "text-fg"}>{inv.lastDeploy.state === "READY" ? "Riuscito" : inv.lastDeploy.state === "ERROR" ? "Fallito" : inv.lastDeploy.state}</span><span className="block text-xs text-faint">{fmtDateTime(inv.lastDeploy.createdAt)} · build {fmtMs(inv.lastDeploy.durationMs)}</span></span> : "—"],
    ["Creato", fmtDate(inv.createdAt)],
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        back={{ href: "/", label: "Progetti" }}
        title={<span className="flex flex-wrap items-center gap-3"><ProjectIcon id={p.id} name={inv.name} url={inv.iconUrl} className="h-10 w-10 text-base" />{inv.name}<StatusPill level={p.level} size="md" /></span>}
        subtitle={inv.description ?? undefined}
        actions={
          <>
            <ExtButton href={inv.prodUrl}>Sito</ExtButton>
            <ExtButton href={inv.repoUrl}>Repo</ExtButton>
            <ExtButton href={inv.vercelUrl}>Vercel</ExtButton>
            {inv.repoUrl && <ExtButton href={`${inv.repoUrl}/security/dependabot`}>Dependabot</ExtButton>}
          </>
        }
      />

      <div className={`flex gap-3 rounded-xl border p-4 ${p.level === "green" ? "border-ok/20 bg-ok/5" : `${LEVEL_STYLE[p.level].soft} border-transparent ring-1 ring-inset ${LEVEL_STYLE[p.level].ring}`}`}>
        <StatusIcon level={p.level} className="mt-0.5 h-5 w-5" />
        <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-fg">
          <p>{summary(p.level, counts)}</p>
          {open.length > 1 && <p className="mt-1 text-sm text-muted">Parti da qui: <span className="font-medium text-fg">{open[0].title}</span></p>}
          {open.length > 0 && (
            <div className="mt-3">
              <PromptButton prompt={buildProjectPrompt(open, inv, muted)} label={open.length === 1 ? "Prompt per Claude Code" : `Prompt per tutti i ${open.length} problemi`} />
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-8">
          {OPEN.map((l) => {
            const rs = open.filter((r) => r.level === l);
            if (!rs.length) return null;
            return (
              <section key={l}>
                <SectionTitle count={rs.length}>
                  <span className={`flex items-center gap-2 ${LEVEL_STYLE[l].text}`}><StatusIcon level={l} className="h-4 w-4" />{LEVEL_LABEL[l]}</span>
                </SectionTitle>
                <Card>
                  <ul className="divide-y divide-line">
                    {rs.map((r) => <ProblemRow key={r.id} r={r} projectName={inv.name} inv={inv} showProject={false} />)}
                  </ul>
                </Card>
              </section>
            );
          })}

          <AnalyticsSection a={inv.analytics} vercelUrl={inv.vercelUrl} name={inv.name} />

          {ok.length > 0 && (
            <details className="group">
              <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted hover:text-fg">
                <StatusIcon level="green" className="h-4 w-4" />
                Controlli superati
                <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">{ok.length}</span>
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 transition group-open:rotate-90" aria-hidden><path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </summary>
              <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm text-muted sm:grid-cols-2">
                {ok.map((r) => (
                  <li key={r.id} className="flex items-start gap-2"><StatusIcon level="green" className="mt-0.5 h-3.5 w-3.5" />{r.title}</li>
                ))}
              </ul>
            </details>
          )}

          {muted.length > 0 && (
            <p className="text-sm text-faint">
              {muted.length === 1 ? "1 avviso silenziato" : `${muted.length} avvisi silenziati`} su questo progetto · <Link href="/silenzia" className="underline underline-offset-2 hover:text-muted">gestisci</Link>
            </p>
          )}
        </div>

        <aside className="grid content-start gap-4 md:grid-cols-2 lg:flex lg:flex-col">
          <Card className="p-4">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Salute · 30 giorni</h2>
            <div className="flex flex-col gap-5">
              <Metric label="Uptime" value={uptime == null ? "—" : `${uptime.toFixed(2)}%`} hint={`${metrics.length} controlli`} tone={uptime != null && uptime < 99 ? "bad" : undefined}>
                <UptimeStrip buckets={buckets} label="Uptime negli ultimi 30 giorni" />
              </Metric>
              <Metric label="Tempo di risposta" value={fmtMs(inv.siteMs)} hint={avg != null ? `media ${fmtMs(avg)}` : undefined}>
                <Spark label="Tempo di risposta negli ultimi 30 giorni" values={metrics.map((m) => m.response_ms)} />
              </Metric>
              <Metric label="Durata build" value={fmtMs(inv.lastDeploy?.durationMs)} hint={avgBuild != null ? `media ${fmtMs(avgBuild)}` : undefined} axis={["meno recente", "ultimo deploy"]}>
                <Bars label="Durata degli ultimi deploy" values={builds.map((b) => ({ v: b.ms, bad: b.state === "ERROR" }))} />
              </Metric>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Inventario</h2>
            <dl className="flex flex-col divide-y divide-line text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
                  <dt className="text-xs text-faint">{k}</dt>
                  <dd className="break-words text-muted">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function AnalyticsSection({ a, vercelUrl, name }: { a: Analytics | null | undefined; vercelUrl: string; name: string }) {
  if (a === undefined) return null; // snapshot precedente agli analytics: niente da dire
  const t = weekTrend(a);
  // Lettura fallita ma con dati buoni dell'ultima volta: si mostrano quelli, con un avviso.
  const stale = !!a?.enabled && !!a.error && !!a.daily;
  const staleNote = stale && (
    <p className="flex items-start gap-2 text-xs text-muted">
      <StatusIcon level="yellow" className="mt-px h-3.5 w-3.5" />
      <span>Dati di {ago(a.fetchedAt)}: l&apos;ultimo aggiornamento non è riuscito ({a.error}). Riprovo al prossimo controllo.</span>
    </p>
  );
  return (
    <section id="analytics" className="scroll-mt-20">
      <SectionTitle right={a?.enabled && a.daily ? <span className="text-xs text-faint">ultimi 30 giorni · letti {ago(a.fetchedAt)}</span> : undefined}>
        <svg viewBox="0 0 16 16" className="h-4 w-4 text-viz" aria-hidden><path d="M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        Visite
      </SectionTitle>
      {!a || !a.enabled ? (
        <Card className="flex flex-col gap-3 p-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Web Analytics non è attivo su questo sito: attivalo su Vercel e aggiungi <code className="rounded bg-surface-3 px-1 font-mono text-xs text-fg">&lt;Analytics /&gt;</code> nel layout.</p>
          <ExtButton href={`${vercelUrl}/analytics`} className="self-start sm:self-auto">Attiva su Vercel</ExtButton>
        </Card>
      ) : a.error && !a.daily ? (
        <Card className="p-4 text-sm text-muted">Non sono riuscito a leggere gli analytics ({a.error}). Riprovo al prossimo controllo.</Card>
      ) : !a.period?.pageviews ? (
        <Card className="flex flex-col gap-3 p-4 text-sm text-muted">
          <p>
            Nessuna visita negli ultimi 30 giorni.
            {a.lifetime?.pageviews ? <> Da quando gli analytics sono attivi: {fmtN(a.lifetime.pageviews)} visualizzazioni di {fmtN(a.lifetime.visitors)} visitatori.</> : null}
          </p>
          {staleNote}
        </Card>
      ) : (
        <Card className="flex flex-col gap-6 p-4 sm:p-5">
          {staleNote}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Num label="Visitatori" value={fmtN(a.period?.visitors ?? 0)} />
            <Num label="Visualizzazioni" value={fmtN(a.period?.pageviews ?? 0)} />
            <Num label="Ultimi 7 giorni" value={fmtN(t?.last ?? 0)} extra={<Trend pct={t?.pct} />} hint="visualizzazioni, fino a ieri" />
            <Num label="Da sempre" value={fmtN(a.lifetime?.pageviews ?? 0)} hint={`${fmtN(a.lifetime?.visitors ?? 0)} visitatori`} />
          </div>
          {a.daily && <DailyChart days={a.daily} label={`Visite di ${name}`} />}
          <div className="grid gap-6 sm:grid-cols-2">
            <RankList title="Pagine più viste" rows={a.pages} name={pageName} />
            <RankList title="Da dove arrivano" rows={a.referrers} name={referrerName} />
            <RankList title="Paesi" rows={a.countries} name={countryName} />
            <RankList title="Dispositivi" rows={a.devices} name={deviceName} />
          </div>
        </Card>
      )}
    </section>
  );
}

function Num({ label, value, hint, extra }: { label: string; value: string; hint?: string; extra?: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-2"><span className="font-display text-xl font-bold tabular-nums text-fg">{value}</span>{extra}</p>
      {hint && <p className="text-[11px] text-faint">{hint}</p>}
    </div>
  );
}

/** Uptime in 60 fasce sugli ultimi 30 giorni (12 ore ciascuna): una fascia è rossa se contiene almeno un fermo. */
function uptimeBuckets(metrics: { taken_at: string; up: boolean | null }[], nb = 60): (boolean | null)[] {
  const span = 30 * 86_400_000;
  const start = Date.now() - span;
  const buckets: (boolean | null)[] = Array.from({ length: nb }, () => null);
  for (const m of metrics) {
    if (m.up === null) continue;
    const i = Math.min(nb - 1, Math.floor(((new Date(m.taken_at).getTime() - start) / span) * nb));
    if (i < 0) continue;
    buckets[i] = buckets[i] === false ? false : m.up;
  }
  return buckets;
}

function Metric({ label, value, hint, tone, axis = ["30 giorni fa", "oggi"], children }: { label: string; value: string; hint?: string; tone?: "bad"; axis?: [string, string]; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-sm text-muted">{label}</span>
        <span className="text-right">
          <span className={`font-semibold tabular-nums ${tone === "bad" ? "text-bad" : "text-fg"}`}>{value}</span>
          {hint && <span className="ml-1.5 text-xs text-faint">{hint}</span>}
        </span>
      </div>
      {children}
      <div className="mt-1 flex justify-between text-[10px] text-faint"><span>{axis[0]}</span><span>{axis[1]}</span></div>
    </div>
  );
}
