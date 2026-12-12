import Link from "next/link";
import { getOverview } from "@/lib/queries";
import { parseVersion } from "@/lib/util";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

const COLS: [string, string][] = [
  ["next", "Next"],
  ["react", "React"],
  ["typescript", "TypeScript"],
  ["tailwindcss", "Tailwind"],
  ["eslint", "ESLint"],
];

function cell(cur: string | null, latest: string | null): { text: string; cls: string; title: string } {
  if (!cur) return { text: "—", cls: "text-neutral-600", title: "non usato" };
  const c = parseVersion(cur);
  const l = parseVersion(latest);
  const text = cur.replace(/^[\^~]/, "");
  if (!c || !l) return { text, cls: "text-neutral-300", title: "" };
  if (l[0] > c[0]) return { text, cls: "bg-amber-400/20 text-amber-200", title: `${l[0] - c[0]} major indietro → ${latest}` };
  if (l[1] > c[1]) return { text, cls: "bg-amber-400/10 text-amber-100", title: `minor indietro → ${latest}` };
  return { text, cls: "bg-emerald-500/10 text-emerald-200", title: "aggiornato" };
}

export default async function DipendenzePage() {
  const o = await getOverview();
  const rows = o.projects.filter((p) => p.id.startsWith("prj_"));
  const latest = (k: string) => rows.map((p) => p.inv.latest[k]).find(Boolean) ?? null;
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Dipendenze</h1>
        <p className="text-sm text-neutral-400">Versioni dichiarate nei package.json. Ultime su npm: {COLS.map(([k, l]) => `${l} ${latest(k) ?? "?"}`).join(" · ")}</p>
      </header>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-3 py-2">Progetto</th>
              {COLS.map(([, l]) => <th key={l} className="px-3 py-2">{l}</th>)}
              <th className="px-3 py-2">Node (Vercel)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const node = parseVersion(p.inv.nodeVersion);
              return (
                <tr key={p.id} className="border-b border-white/5 last:border-0">
                  <td className="px-3 py-2"><Link href={`/progetti/${encodeURIComponent(p.inv.name)}`} className="hover:underline">{p.inv.name}</Link></td>
                  {COLS.map(([k]) => {
                    const c = cell(p.inv.versions[k], p.inv.latest[k]);
                    return <td key={k} className="px-3 py-1.5"><span title={c.title} className={`rounded px-1.5 py-0.5 font-mono text-xs ${c.cls}`}>{c.text}</span></td>;
                  })}
                  <td className="px-3 py-1.5">
                    <span className={`rounded px-1.5 py-0.5 font-mono text-xs ${node && node[0] < 22 ? "bg-red-500/20 text-red-200" : "text-neutral-300"}`}>{p.inv.nodeVersion ?? "—"}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-neutral-500">Verde = aggiornato · giallo chiaro = minor indietro · giallo = major indietro · — = non usato o repo non leggibile.</p>
    </div>
  );
}
