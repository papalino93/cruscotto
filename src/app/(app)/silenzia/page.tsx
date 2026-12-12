import { q } from "@/lib/db";
import { getMutes, getOverview } from "@/lib/queries";
import { unmuteAction } from "@/app/mutes";
import { Card } from "@/components/ui";
import { fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SilenziaPage() {
  const [mutes, o] = await Promise.all([getMutes(), getOverview()]);
  const names = new Map(o.projects.map((p) => [p.id, p.inv.name]));
  // progetti noti anche se non più nell'ultimo giro
  const known = await q<{ id: string; name: string }>(`SELECT id, name FROM projects`);
  for (const k of known) if (!names.has(k.id)) names.set(k.id, k.name);
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Silenziati</h1>
        <p className="text-sm text-neutral-400">Avvisi marcati “lo so, ignora”: non contano nei contatori e non generano notifiche.</p>
      </header>
      {mutes.length === 0 ? (
        <Card className="p-6 text-neutral-400">Nessun avviso silenziato. Puoi silenziarne uno dalla home o dal dettaglio di un progetto.</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {mutes.map((m) => (
            <li key={m.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                <div>
                  <span className="font-medium">{m.project_id ? (names.get(m.project_id) ?? m.project_id) : "Tutti i progetti"}</span>
                  <span className="mx-2 text-neutral-500">·</span>
                  <code className="text-neutral-300">{m.check_key}</code>
                  <p className="text-xs text-neutral-500">{m.until ? `fino al ${fmtDate(m.until)}` : "per sempre"}{m.note ? ` — ${m.note}` : ""}</p>
                </div>
                <form action={unmuteAction}><input type="hidden" name="id" value={m.id} /><button className="rounded border border-white/15 px-2 py-1 text-xs hover:bg-white/10">Riattiva</button></form>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {o.mutedCount > 0 && <p className="text-xs text-neutral-500">Nell’ultimo controllo {o.mutedCount} esiti risultavano silenziati.</p>}
    </div>
  );
}
