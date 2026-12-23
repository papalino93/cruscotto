import Link from "next/link";
import { getOverview, type ProjectView } from "@/lib/queries";
import { LEVEL_LABEL, type Level } from "@/lib/types";
import { Empty, ExtButton, LEVEL_PLURAL, LEVEL_STYLE, LEVELS, PageHeader, StatusIcon, StatusPill, plural, projectHref } from "@/components/ui";
import { ProjectIcon } from "@/components/ProjectIcon";
import { RefreshButton } from "@/components/RefreshButton";
import { ago } from "@/lib/format";
import { fmtShort } from "@/lib/analytics-format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progetti" };

export default async function Home() {
  const o = await getOverview();
  const globalIssues = o.actions.filter((a) => !a.project_id); // già ordinati dal più grave
  const projCount = (l: Level) => o.projects.filter((p) => p.level === l).length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Progetti"
        subtitle={o.run ? <>{o.projects.length === 1 ? "1 progetto" : `${o.projects.length} progetti`} · ultimo controllo {ago(o.run.finished_at)}</> : "Nessun controllo ancora eseguito"}
        actions={<RefreshButton />}
      />

      {o.run && (
        <section aria-label="Riepilogo" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
          {LEVELS.map((l) => {
            const n = projCount(l);
            const inner = (
              <>
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <StatusIcon level={l} className="h-3.5 w-3.5" />
                  {LEVEL_LABEL[l]}
                </span>
                <span className={`mt-1 block font-display text-3xl font-bold tabular-nums ${n && l !== "green" ? LEVEL_STYLE[l].text : "text-fg"}`}>{n}</span>
                <span className="text-xs text-faint">{n === 1 ? "progetto" : "progetti"}</span>
              </>
            );
            return l === "green" ? (
              <div key={l} className="bg-surface p-4">{inner}</div>
            ) : (
              <Link key={l} href={`/problemi?livello=${l}`} className="group bg-surface p-4 transition hover:bg-surface-2">
                {inner}
              </Link>
            );
          })}
        </section>
      )}

      {o.run && isStale(o.run.finished_at) && (
        <p className="-mt-4 flex items-start gap-2 text-sm text-muted">
          <StatusIcon level="yellow" className="mt-0.5 h-4 w-4" />
          <span>I dati sono di {ago(o.run.finished_at)}: i controlli automatici sembrano fermi. Premi “Aggiorna ora” per lo stato di adesso.</span>
        </p>
      )}

      {globalIssues.length > 0 && (
        <Link href="/problemi?progetto=_account" className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm ring-1 ring-inset transition hover:brightness-125 ${LEVEL_STYLE[globalIssues[0].level].soft} ${LEVEL_STYLE[globalIssues[0].level].ring}`}>
          <StatusIcon level={globalIssues[0].level} />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium text-fg">Account e token: </span>
            <span className="text-muted">{globalIssues[0].title}{globalIssues.length > 1 ? ` (+${globalIssues.length - 1})` : ""}</span>
          </span>
          <span className="shrink-0 text-xs text-muted">Vedi →</span>
        </Link>
      )}

      {o.projects.length === 0 ? (
        <Empty icon={null}>{o.run ? "Nessun progetto trovato su Vercel." : "Premi “Aggiorna ora” per il primo controllo."}</Empty>
      ) : (
        <section aria-label="Elenco progetti">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {o.projects.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** GitHub Actions ritarda spesso di qualche ora: oltre 12 non è più un ritardo. */
const isStale = (finishedAt: string) => Date.now() - new Date(finishedAt).getTime() > 12 * 3600_000;

function ProjectCard({ p }: { p: ProjectView }) {
  const open = p.results.filter((r) => r.level !== "green" && !r.muted);
  const counts = LEVELS.slice(0, 3).map((l) => [l, open.filter((r) => r.level === l).length] as const).filter(([, n]) => n > 0);
  const top = open[0];
  const host = p.inv.prodUrl?.replace(/^https?:\/\//, "");
  const accent = p.level === "red" ? "before:bg-bad" : p.level === "yellow" ? "before:bg-warn" : p.level === "blue" ? "before:bg-info" : "before:bg-ok/60";

  return (
    <li className={`group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition before:absolute before:inset-y-0 before:left-0 before:w-[3px] hover:border-line-strong hover:bg-surface-2 ${accent}`}>
      <div className="flex flex-1 flex-col gap-3 p-4 pl-5">
        <div className="flex items-start justify-between gap-3">
          <ProjectIcon id={p.id} name={p.inv.name} url={p.inv.iconUrl} />
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 break-words font-semibold leading-snug text-fg">
              {/* Il link copre tutta la card; i link rapidi stanno sopra (z-10). */}
              <Link href={projectHref(p.inv.name)} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-info">
                {p.inv.name}
              </Link>
            </h2>
            <p className="truncate font-mono text-xs text-faint">{host ?? "senza URL"}</p>
          </div>
          <StatusPill level={p.level} />
        </div>

        {p.inv.description && <p className="line-clamp-1 text-sm text-muted sm:line-clamp-2">{p.inv.description}</p>}

        <div className="mt-auto">
          {top ? (
            <p className="flex items-start gap-2 text-sm text-fg">
              <StatusIcon level={top.level} className="mt-0.5 h-4 w-4" />
              <span className="line-clamp-2">{top.title}</span>
            </p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted">
              <StatusIcon level="green" />
              Tutti i controlli sono a posto
            </p>
          )}
          {counts.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-faint">
              {counts.map(([l, n]) => (
                <span key={l} className="inline-flex items-center gap-1">
                  <span className={`h-1.5 w-1.5 rounded-full ${LEVEL_STYLE[l].bar}`} />
                  {plural(n, LEVEL_PLURAL[l])}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      <div className="relative z-10 flex items-center gap-1.5 border-t border-line px-4 py-2.5 pl-5">
        <ExtButton href={p.inv.prodUrl}>Sito</ExtButton>
        <ExtButton href={p.inv.repoUrl}>Repo</ExtButton>
        <ExtButton href={p.inv.vercelUrl}>Vercel</ExtButton>
        {p.inv.analytics?.enabled && p.inv.analytics.period ? (
          <Link href={`${projectHref(p.inv.name)}#analytics`} className="ml-auto inline-flex min-h-8 items-center gap-1.5 rounded-md px-1.5 text-[11px] text-muted hover:text-fg" title="Visitatori negli ultimi 30 giorni">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-viz" aria-hidden><path d="M2.5 13.5h11M4.5 11V8M8 11V4.5M11.5 11V6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <span className="tabular-nums">{fmtShort(p.inv.analytics.period.visitors)}</span>
            <span className="hidden sm:inline">visitatori</span>
          </Link>
        ) : (
          <span className="ml-auto hidden text-[11px] text-faint sm:inline">
            {p.inv.versions.next ? `Next ${p.inv.versions.next.replace(/^[\^~]/, "")}` : ""}
          </span>
        )}
      </div>
    </li>
  );
}
