import Link from "next/link";
import { getOverview } from "@/lib/queries";
import { parseVersion } from "@/lib/util";
import { Card, Empty, PageHeader, projectHref } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dipendenze" };

const COLS: [string, string][] = [
  ["next", "Next"],
  ["react", "React"],
  ["typescript", "TypeScript"],
  ["tailwindcss", "Tailwind"],
  ["eslint", "ESLint"],
];

type Tone = "major" | "minor" | "ok" | "none" | "unknown";
const TONE: Record<Tone, string> = {
  major: "bg-warn/15 text-warn ring-1 ring-inset ring-warn/30",
  minor: "bg-warn/[0.06] text-warn/80",
  ok: "text-ok/90",
  none: "text-faint",
  unknown: "text-muted",
};

function cell(cur: string | null, latest: string | null): { text: string; tone: Tone; title: string; behind: number } {
  if (!cur) return { text: "—", tone: "none", title: "non usato", behind: 0 };
  const c = parseVersion(cur);
  const l = parseVersion(latest);
  const text = cur.replace(/^[\^~]/, "");
  if (!c || !l) return { text, tone: "unknown", title: "versione non confrontabile", behind: 0 };
  // Stessa regola del controllo (src/checks/deps.ts): con "^5" è dichiarato solo il major, quindi il minor non si confronta.
  const parts = (cur.match(/\d+/g) ?? []).length;
  if (l[0] > c[0]) return { text, tone: "major", title: `${l[0] - c[0]} major indietro: ultima ${latest}`, behind: 10 * (l[0] - c[0]) };
  if (parts >= 2 && l[1] > c[1]) return { text, tone: "minor", title: `${l[1] - c[1]} minor indietro: ultima ${latest}`, behind: 1 };
  return { text, tone: "ok", title: "aggiornato", behind: 0 };
}

export default async function DipendenzePage() {
  const o = await getOverview();
  const projects = o.projects.filter((p) => p.id.startsWith("prj_"));
  const latest = (k: string) => projects.map((p) => p.inv.latest[k]).find(Boolean) ?? null;
  const nodeOld = (v: string | null) => {
    const n = parseVersion(v);
    return !!n && n[0] < 22;
  };

  const rows = projects
    .map((p) => {
      const cells = COLS.map(([k]) => cell(p.inv.versions[k], p.inv.latest[k]));
      const score = cells.reduce((a, c) => a + c.behind, 0) + (nodeOld(p.inv.nodeVersion) ? 20 : 0);
      return { p, cells, score };
    })
    .sort((a, b) => b.score - a.score || a.p.inv.name.localeCompare(b.p.inv.name));
  const behind = rows.filter((r) => r.score > 0).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dipendenze"
        subtitle={!projects.length ? "Versioni dichiarate nei package.json." : behind === 0 ? `Tutti i ${projects.length} progetti sono aggiornati.` : `${behind === 1 ? "1 progetto" : `${behind} progetti`} su ${projects.length} ${behind === 1 ? "ha" : "hanno"} qualcosa da aggiornare. In alto chi è più indietro.`}
      />

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted" aria-label="Legenda">
        <li className="flex items-center gap-2"><span className={`rounded px-1.5 py-0.5 font-mono ${TONE.ok}`}>16.5.1</span>aggiornato</li>
        <li className="flex items-center gap-2"><span className={`rounded px-1.5 py-0.5 font-mono ${TONE.minor}`}>16.2.0</span>minor indietro</li>
        <li className="flex items-center gap-2"><span className={`rounded px-1.5 py-0.5 font-mono ${TONE.major}`}>14.2.3</span>major indietro</li>
        <li className="flex items-center gap-2"><span className="rounded bg-bad/15 px-1.5 py-0.5 font-mono text-bad ring-1 ring-inset ring-bad/30">18.x</span>Node deprecato</li>
        <li className="flex items-center gap-2"><span className={`font-mono ${TONE.none}`}>—</span>non usato</li>
      </ul>

      {rows.length === 0 ? (
        <Empty icon={null}>Nessun progetto da mostrare.</Empty>
      ) : (
        <>
        {/* Telefono: un blocco per progetto, con tutte le versioni come etichette. */}
        <ul className="flex flex-col gap-3 sm:hidden">
          {rows.map(({ p, cells, score }) => (
            <Card as="li" key={p.id} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <Link href={projectHref(p.inv.name)} className="truncate font-semibold text-fg hover:underline">{p.inv.name}</Link>
                <span className={`shrink-0 text-xs ${score > 0 ? "text-warn" : "text-ok"}`}>{score > 0 ? "da aggiornare" : "aggiornato"}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                {cells.map((c, i) => (
                  <div key={COLS[i][0]} className="flex items-center justify-between gap-2">
                    <dt className="text-faint">{COLS[i][1]}</dt>
                    <dd><span className={`rounded px-1.5 py-0.5 font-mono ${TONE[c.tone]}`}>{c.text}</span>{c.tone !== "ok" && c.tone !== "none" && c.title && <span className="sr-only"> ({c.title})</span>}</dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-faint">Node</dt>
                  <dd><span className={`rounded px-1.5 py-0.5 font-mono ${nodeOld(p.inv.nodeVersion) ? "bg-bad/15 text-bad ring-1 ring-inset ring-bad/30" : "text-muted"}`}>{p.inv.nodeVersion ?? "—"}</span></dd>
                </div>
              </dl>
            </Card>
          ))}
        </ul>
        <p className="font-mono text-[11px] text-faint sm:hidden">Ultime: {COLS.map(([k, l]) => `${l} ${latest(k) ?? "?"}`).join(" · ")}</p>
        <Card className="scroll-thin hidden min-w-0 overflow-x-auto sm:block">
          <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr className="text-xs text-faint">
                <th scope="col" className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-3 font-medium">Progetto</th>
                {COLS.map(([k, l]) => (
                  <th key={k} scope="col" className="border-b border-line px-3 py-3 font-medium">
                    <span className="block text-muted">{l}</span>
                    <span className="font-mono text-[11px] font-normal">ultima {latest(k) ?? "?"}</span>
                  </th>
                ))}
                <th scope="col" className="border-b border-line px-3 py-3 font-medium">
                  <span className="block text-muted">Node</span>
                  <span className="text-[11px] font-normal">su Vercel</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, cells }) => (
                <tr key={p.id} className="group">
                  <th scope="row" className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-2.5 font-medium group-last:border-0 group-hover:bg-surface-2">
                    <Link href={projectHref(p.inv.name)} className="text-fg hover:underline">{p.inv.name}</Link>
                  </th>
                  {cells.map((c, i) => (
                    <td key={COLS[i][0]} className="border-b border-line px-3 py-2.5 group-last:border-0 group-hover:bg-surface-2">
                      <span title={c.title} className={`rounded px-1.5 py-0.5 font-mono text-xs ${TONE[c.tone]}`}>{c.text}</span>
                      {c.tone === "major" && <span className="sr-only"> ({c.title})</span>}
                    </td>
                  ))}
                  <td className="border-b border-line px-3 py-2.5 group-last:border-0 group-hover:bg-surface-2">
                    <span className={`rounded px-1.5 py-0.5 font-mono text-xs ${nodeOld(p.inv.nodeVersion) ? "bg-bad/15 text-bad ring-1 ring-inset ring-bad/30" : "text-muted"}`}>{p.inv.nodeVersion ?? "—"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}
      <p className="hidden text-xs text-faint sm:block">Passa sopra una versione per vedere di quanto è indietro. “—” vuol dire pacchetto non usato o repo non leggibile.</p>
    </div>
  );
}
