import Link from "next/link";
import { getOverview } from "@/lib/queries";
import { LEVEL_LABEL, type Level } from "@/lib/types";
import { Badge, Card, Dot, ExtLink, LEVEL_STYLE } from "@/components/ui";
import { RefreshButton } from "@/components/RefreshButton";
import { MuteButton } from "@/components/MuteButton";
import { ago, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const LEVELS: Level[] = ["red", "yellow", "blue", "green"];

export default async function Home() {
  const o = await getOverview();
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Cosa devo fare</h1>
          <p className="text-sm text-neutral-400">
            {o.run ? <>Ultimo controllo: {ago(o.run.finished_at)} · {o.projects.length} progetti</> : "Nessun controllo eseguito"}
          </p>
        </div>
        <RefreshButton />
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {LEVELS.map((l) => (
          <Card key={l} className={`p-4 ${o.counts[l] && l !== "green" ? LEVEL_STYLE[l].bg : ""}`}>
            <div className="flex items-center gap-2 text-sm text-neutral-400"><Dot level={l} />{LEVEL_LABEL[l]}</div>
            <div className="mt-1 text-3xl font-semibold tabular-nums">{o.counts[l]}</div>
          </Card>
        ))}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Azioni ({o.actions.length})</h2>
        {o.actions.length === 0 ? (
          <Card className="p-6 text-neutral-400">{o.run ? "Tutto a posto. 🎉" : "Premi “Aggiorna ora” per il primo controllo."}</Card>
        ) : (
          <ul className="flex flex-col gap-2">
            {o.actions.map((a) => (
              <li key={a.id}>
                <Card className="flex flex-col gap-1 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge level={a.level}>{LEVEL_LABEL[a.level]}</Badge>
                    {a.project_id ? (
                      <Link href={`/progetti/${encodeURIComponent(a.projectName)}`} className="font-medium hover:underline">{a.projectName}</Link>
                    ) : (
                      <span className="font-medium">Globale</span>
                    )}
                    <span className="text-neutral-300">{a.title}</span>
                  </div>
                  {a.action && <p className="text-sm text-neutral-400">{a.action}</p>}
                  <div className="mt-1 flex items-center gap-4 text-sm">
                    <ExtLink href={a.link}>Apri →</ExtLink>
                    <MuteButton projectId={a.project_id} checkKey={a.check_key} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Progetti</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {o.projects.map((p) => {
            const issues = p.results.filter((r) => r.level !== "green" && !r.muted);
            return (
              <Link key={p.id} href={`/progetti/${encodeURIComponent(p.inv.name)}`}>
                <Card className={`h-full p-4 transition hover:bg-white/[0.06] ${p.level === "red" ? "border-red-500/40" : ""}`}>
                  <div className="flex items-center gap-2">
                    <Dot level={p.level} className="h-3 w-3" />
                    <span className="font-medium">{p.inv.name}</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-neutral-500">{p.inv.prodUrl?.replace("https://", "") ?? "senza URL"}</p>
                  <ul className="mt-3 flex flex-col gap-1 text-sm text-neutral-300">
                    {issues.slice(0, 3).map((r) => (
                      <li key={r.id} className="flex gap-2"><Dot level={r.level} className="mt-1.5" /><span className="line-clamp-2">{r.title}</span></li>
                    ))}
                    {issues.length > 3 && <li className="text-xs text-neutral-500">+ altri {issues.length - 3}</li>}
                    {issues.length === 0 && <li className="text-neutral-500">Tutto OK</li>}
                  </ul>
                  <p className="mt-3 text-xs text-neutral-500">
                    {p.inv.versions.next ? `Next ${p.inv.versions.next.replace(/^[\^~]/, "")} · ` : ""}
                    deploy {p.inv.lastDeploy ? ago(p.inv.lastDeploy.createdAt) : "—"} · creato {fmtDate(p.inv.createdAt)}
                  </p>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
