import Link from "next/link";
import { getOverview } from "@/lib/queries";
import { LEVEL_LABEL, type Level } from "@/lib/types";
import { Card, Empty, LEVEL_STYLE, PageHeader, SectionTitle, StatusIcon, projectHref } from "@/components/ui";
import { ProblemRow } from "@/components/ProblemRow";
import { ago } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Problemi" };

const OPEN: Level[] = ["red", "yellow", "blue"];
type SP = { livello?: string; progetto?: string; per?: string };
type RawSP = { [K in keyof SP]?: string | string[] };
/** Valore del filtro "Account e token": col trattino basso iniziale non può essere il nome di un progetto Vercel. */
const ACCOUNT = "_account";
/** Un parametro ripetuto nell'indirizzo arriva come array: si tiene il primo. */
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ProblemiPage({ searchParams }: { searchParams: Promise<RawSP> }) {
  const raw = await searchParams;
  const sp: SP = { livello: [raw.livello ?? []].flat().join(","), progetto: one(raw.progetto), per: one(raw.per) };
  const o = await getOverview();

  const invById = new Map(o.projects.map((p) => [p.id, p.inv]));
  const levels = (sp.livello ?? "").split(",").filter((l): l is Level => OPEN.includes(l as Level));
  const project = sp.progetto ?? "";
  const by = sp.per === "progetto" ? "progetto" : "gravita";

  const matchProject = (a: (typeof o.actions)[number]) => !project || (project === ACCOUNT ? !a.project_id : !!a.project_id && a.projectName === project);
  const forCounts = o.actions.filter(matchProject);
  const list = forCounts.filter((a) => !levels.length || levels.includes(a.level));

  // Costruisce un link che cambia un solo filtro e mantiene gli altri.
  const href = (patch: Partial<SP>) => {
    const next = { livello: levels.join(","), progetto: project, per: by === "progetto" ? "progetto" : "", ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/problemi${qs ? `?${qs}` : ""}`;
  };
  const toggleLevel = (l: Level) => (levels.includes(l) ? levels.filter((x) => x !== l) : [...levels, l]).join(",");

  const projectsWithIssues = [...new Set(o.actions.map((a) => (a.project_id ? a.projectName : ACCOUNT)))];
  const hasGlobal = projectsWithIssues.includes(ACCOUNT);
  const projectNames = o.projects.map((p) => p.inv.name).filter((n) => projectsWithIssues.includes(n));

  const groups: { key: string; title: React.ReactNode; items: typeof list }[] =
    by === "progetto"
      ? [...new Set(list.map((a) => (a.project_id ? a.projectName : ACCOUNT)))].map((name) => {
          const items = list.filter((a) => (a.project_id ? a.projectName : ACCOUNT) === name);
          return {
            key: name,
            title: items[0].project_id ? <Link href={projectHref(name)} className="hover:text-fg">{name}</Link> : "Account e token",
            items,
          };
        })
      : OPEN.map((l) => ({
          key: l,
          title: <span className={`flex items-center gap-2 ${LEVEL_STYLE[l].text}`}><StatusIcon level={l} className="h-4 w-4" />{LEVEL_LABEL[l]}</span>,
          items: list.filter((a) => a.level === l),
        })).filter((g) => g.items.length);

  const filtered = levels.length > 0 || !!project;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Problemi"
        subtitle={o.run ? <>Tutto ciò che non è verde, dal più grave · ultimo controllo {ago(o.run.finished_at)}</> : "Nessun controllo ancora eseguito"}
      />

      <Card className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-faint">Gravità</span>
          <div className="flex flex-wrap gap-2">
            <Chip href={href({ livello: "" })} on={!levels.length}>Tutte <Count n={forCounts.length} /></Chip>
            {OPEN.map((l) => {
              const n = forCounts.filter((a) => a.level === l).length;
              return (
                <Chip key={l} href={href({ livello: toggleLevel(l) })} on={levels.includes(l)} level={l} disabled={!n && !levels.includes(l)}>
                  <StatusIcon level={l} className="h-3.5 w-3.5" />
                  {LEVEL_LABEL[l]} <Count n={n} />
                </Chip>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-faint">Progetto</span>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            <Chip href={href({ progetto: "" })} on={!project}>Tutti</Chip>
            {projectNames.map((n) => (
              <Chip key={n} href={href({ progetto: project === n ? "" : n })} on={project === n}>{n}</Chip>
            ))}
            {hasGlobal && <Chip href={href({ progetto: project === ACCOUNT ? "" : ACCOUNT })} on={project === ACCOUNT}>Account e token</Chip>}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="inline-flex rounded-lg border border-line-strong p-0.5 text-sm" role="group" aria-label="Raggruppa">
            <Link href={href({ per: "" })} aria-current={by === "gravita" ? "true" : undefined} className={`inline-flex min-h-8 items-center rounded-md px-3 py-1 ${by === "gravita" ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>Per gravità</Link>
            <Link href={href({ per: "progetto" })} aria-current={by === "progetto" ? "true" : undefined} className={`inline-flex min-h-8 items-center rounded-md px-3 py-1 ${by === "progetto" ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>Per progetto</Link>
          </div>
          {filtered && <Link href={href({ livello: "", progetto: "" })} className="text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-fg">Azzera filtri</Link>}
        </div>
      </Card>

      {list.length === 0 ? (
        <Empty>{filtered ? "Nessun problema con questi filtri." : o.run ? "Niente da fare: tutti i progetti sono a posto." : "Premi “Aggiorna ora” nella pagina Progetti."}</Empty>
      ) : (
        groups.map((g) => (
          <section key={g.key}>
            <SectionTitle count={g.items.length}>{g.title}</SectionTitle>
            <Card>
              <ul className="divide-y divide-line">
                {g.items.map((a) => (
                  <ProblemRow key={a.id} r={a} projectName={a.projectName} inv={invById.get(a.project_id ?? "") ?? null} showProject={by === "gravita"} />
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}

      {o.mutedCount > 0 && (
        <p className="text-xs text-faint">
          {o.mutedCount} {o.mutedCount === 1 ? "avviso silenziato non è mostrato" : "avvisi silenziati non sono mostrati"} · <Link href="/silenzia" className="underline underline-offset-2 hover:text-muted">gestisci</Link>
        </p>
      )}
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="font-mono text-[11px] tabular-nums opacity-70">{n}</span>;
}

function Chip({ href, on, level, disabled, children }: { href: string; on: boolean; level?: Level; disabled?: boolean; children: React.ReactNode }) {
  const onCls = level ? `${LEVEL_STYLE[level].soft} ${LEVEL_STYLE[level].ring} ring-1 ring-inset text-fg border-transparent` : "bg-fg text-bg border-fg";
  if (disabled) return <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-faint opacity-60">{children}</span>;
  return (
    <Link href={href} scroll={false} aria-current={on ? "true" : undefined} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${on ? onCls : "border-line-strong text-muted hover:border-fg/40 hover:text-fg"}`}>
      {children}
    </Link>
  );
}
