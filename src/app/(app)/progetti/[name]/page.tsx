import Link from "next/link";
import { notFound } from "next/navigation";
import { getHistory, getProjectByName } from "@/lib/queries";
import { LEVEL_LABEL, type Level } from "@/lib/types";
import { Badge, Card, Dot, ExtLink } from "@/components/ui";
import { Bars, Spark } from "@/components/Spark";
import { MuteButton } from "@/components/MuteButton";
import { fmtDate, fmtDateTime, fmtMs } from "@/lib/format";

export const dynamic = "force-dynamic";

const GROUPS: Level[] = ["red", "yellow", "blue", "green"];

export default async function ProjectPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const p = await getProjectByName(decodeURIComponent(name));
  if (!p) notFound();
  const { metrics, uptime } = await getHistory(p.id);
  const inv = p.inv;
  const builds = [...inv.recentBuilds].reverse();
  const rows: [string, React.ReactNode][] = [
    ["Sito", <ExtLink key="s" href={inv.prodUrl}>{inv.prodUrl?.replace("https://", "") ?? "—"}</ExtLink>],
    ["Domini custom", inv.domains.length ? inv.domains.join(", ") : "—"],
    ["Repo", <ExtLink key="r" href={inv.repoUrl}>{inv.repo ?? "—"}</ExtLink>],
    ["Next / React", `${inv.versions.next ?? "—"} / ${inv.versions.react ?? "—"}`],
    ["Node (Vercel)", inv.nodeVersion ?? "—"],
    ["Framework Vercel", inv.framework ?? "non impostato"],
    ["Ultimo commit", inv.lastCommit ? `${fmtDate(inv.lastCommit.date)} — ${inv.lastCommit.message}` : "—"],
    ["Ultimo deploy", inv.lastDeploy ? `${fmtDateTime(inv.lastDeploy.createdAt)} · ${inv.lastDeploy.state} · ${fmtMs(inv.lastDeploy.durationMs)}` : "—"],
    ["Creato", fmtDate(inv.createdAt)],
  ];
  return (
    <div className="flex flex-col gap-8">
      <header>
        <Link href="/" className="text-sm text-neutral-400 hover:text-white">← Tutti i progetti</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Dot level={p.level} className="h-4 w-4" />
          <h1 className="text-2xl font-semibold tracking-tight">{inv.name}</h1>
          <Badge level={p.level}>{LEVEL_LABEL[p.level]}</Badge>
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <ExtLink href={inv.prodUrl}>Sito</ExtLink>
          <ExtLink href={inv.repoUrl}>Repo</ExtLink>
          <ExtLink href={inv.vercelUrl}>Vercel</ExtLink>
          {inv.repoUrl && <ExtLink href={`${inv.repoUrl}/security/dependabot`}>Dependabot</ExtLink>}
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3 font-medium">Inventario</h2>
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1.5 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="contents"><dt className="text-neutral-500">{k}</dt><dd className="break-words text-neutral-200">{v}</dd></div>
            ))}
          </dl>
        </Card>
        <Card className="flex flex-col gap-4 p-4">
          <h2 className="font-medium">Ultimi 30 giorni</h2>
          <div>
            <div className="flex justify-between text-sm"><span className="text-neutral-400">Uptime</span><span>{uptime == null ? "—" : `${uptime.toFixed(2)}%`} <span className="text-neutral-500">({metrics.length} controlli)</span></span></div>
            <Bars label="Uptime" values={metrics.slice(-120).map((m) => ({ v: 1, bad: m.up === false }))} />
          </div>
          <div>
            <div className="flex justify-between text-sm"><span className="text-neutral-400">Tempo di risposta</span><span>{fmtMs(inv.siteMs)}</span></div>
            <Spark label="Tempo di risposta" values={metrics.slice(-120).map((m) => m.response_ms)} />
          </div>
          <div>
            <div className="flex justify-between text-sm"><span className="text-neutral-400">Durata build (ultimi deploy)</span><span>{fmtMs(inv.lastDeploy?.durationMs)}</span></div>
            <Bars label="Durata build" values={builds.map((b) => ({ v: b.ms, bad: b.state === "ERROR" }))} />
          </div>
        </Card>
      </section>

      {GROUPS.map((l) => {
        const rs = p.results.filter((r) => r.level === l && !r.muted);
        if (!rs.length) return null;
        return (
          <section key={l}>
            <h2 className="mb-2 flex items-center gap-2 font-medium"><Dot level={l} />{LEVEL_LABEL[l]} ({rs.length})</h2>
            <ul className="flex flex-col gap-2">
              {rs.map((r) => (
                <li key={r.id}>
                  <Card className="p-3 text-sm">
                    <p className="text-neutral-200">{r.title}</p>
                    {r.action && <p className="mt-0.5 text-neutral-400">{r.action}</p>}
                    {l !== "green" && (
                      <div className="mt-1.5 flex items-center gap-4"><ExtLink href={r.link}>Apri →</ExtLink><MuteButton projectId={p.id} checkKey={r.check_key} /></div>
                    )}
                    {l === "green" && r.link && <div className="mt-1"><ExtLink href={r.link}>Apri →</ExtLink></div>}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {p.results.some((r) => r.muted) && (
        <p className="text-sm text-neutral-500">{p.results.filter((r) => r.muted).length} avvisi silenziati — gestiscili in <Link href="/silenzia" className="underline">Silenziati</Link>.</p>
      )}
    </div>
  );
}
