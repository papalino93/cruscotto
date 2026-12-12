import Link from "next/link";
import { q } from "@/lib/db";
import { getMutes, getOverview } from "@/lib/queries";
import { unmuteAction } from "@/app/mutes";
import { Card, Empty, Kbd, PageHeader, StatusIcon, btn, projectHref } from "@/components/ui";
import { fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Silenziati" };

export default async function SilenziaPage() {
  const [mutes, o] = await Promise.all([getMutes(), getOverview()]);
  const names = new Map(o.projects.map((p) => [p.id, p.inv.name]));
  // progetti noti anche se non più nell'ultimo giro
  const known = await q<{ id: string; name: string }>(`SELECT id, name FROM projects`);
  for (const k of known) if (!names.has(k.id)) names.set(k.id, k.name);

  // Titolo leggibile dall'ultimo controllo, se l'avviso c'è ancora.
  const results = [...o.projects.flatMap((p) => p.results), ...o.globals];
  const titleOf = (projectId: string | null, key: string) =>
    results.find((r) => r.muted && (projectId === null || r.project_id === projectId) && (key.endsWith("*") ? r.check_key.startsWith(key.slice(0, -1)) : r.check_key === key));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Silenziati" subtitle="Avvisi marcati “lo so, ignora”: non contano nei contatori e non mandano notifiche." />
      {mutes.length === 0 ? (
        <Empty icon={null}>
          <p>Nessun avviso silenziato.</p>
          <p className="text-faint">Puoi silenziarne uno dal menu “Silenzia” in Problemi o nel dettaglio di un progetto.</p>
        </Empty>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {mutes.map((m) => {
              const r = titleOf(m.project_id, m.check_key);
              const pname = m.project_id ? (names.get(m.project_id) ?? m.project_id) : null;
              return (
                <li key={m.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                  {r ? <StatusIcon level={r.level} className="hidden h-[18px] w-[18px] opacity-60 sm:block" /> : <span className="hidden w-[18px] sm:block" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-fg">
                      {pname ? <Link href={projectHref(pname)} className="font-medium text-muted hover:text-fg">{pname}</Link> : <span className="font-medium text-muted">Tutti i progetti</span>}
                      <span className="mx-2 text-faint">·</span>
                      {r ? r.title : <Kbd>{m.check_key}</Kbd>}
                    </p>
                    <p className="mt-0.5 text-xs text-faint">
                      {m.until ? `Silenziato fino al ${fmtDate(m.until)}` : "Silenziato per sempre"}
                      {m.note ? ` · ${m.note}` : ""}
                      {!r && " · non più presente nell'ultimo controllo"}
                    </p>
                  </div>
                  <form action={unmuteAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <button className={btn.small}>Riattiva</button>
                  </form>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
