import type { AnalyticsRow } from "@/lib/types";
import { fmtN, ranked } from "@/lib/analytics-format";

/** Classifica con barra sottile proporzionale ai visitatori: nome, barra, numero. */
export function RankList({ title, rows, name, empty = "Nessun dato nel periodo." }: { title: string; rows?: AnalyticsRow[]; name: (s: string) => string; empty?: string }) {
  const list = ranked(rows).slice(0, 6);
  const max = Math.max(1, ...list.map((r) => r.visitors));
  return (
    <div className="min-w-0">
      <h3 className="mb-2 flex items-baseline justify-between text-xs font-semibold text-muted">
        {title}
        <span className="text-[10px] font-normal text-faint">visitatori</span>
      </h3>
      {list.length === 0 ? (
        <p className="text-xs text-faint">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((r) => (
            <li key={r.name} title={`${name(r.name)}: ${fmtN(r.visitors)} visitatori, ${fmtN(r.pageviews)} visualizzazioni`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={`min-w-0 truncate ${r.name === "Others" ? "text-faint" : "text-fg"}`}>{name(r.name)}</span>
                <span className="shrink-0 tabular-nums text-muted">{fmtN(r.visitors)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface-3">
                <div className={`h-full rounded-full ${r.name === "Others" ? "bg-viz/40" : "bg-viz"}`} style={{ width: `${Math.max(2, (r.visitors / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Variazione settimanale: freccia + percentuale, colore neutro (non è uno stato). */
export function Trend({ pct, className = "" }: { pct: number | null | undefined; className?: string }) {
  if (pct == null) return <span className={`text-xs text-faint ${className}`} title="Troppe poche visite per un confronto">—</span>;
  const up = pct > 0;
  const flat = pct === 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs tabular-nums ${flat ? "text-faint" : "text-fg"} ${className}`} title="Visualizzazioni: ultimi 7 giorni rispetto ai 7 precedenti">
      {!flat && (
        <svg viewBox="0 0 12 12" className={`h-3 w-3 ${up ? "" : "rotate-180"}`} aria-hidden>
          <path d="M6 9.5V2.5M3 5.5l3-3 3 3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <span className="sr-only">{up ? "in crescita del" : flat ? "stabile," : "in calo del"}</span>
      {flat ? "stabile" : `${Math.abs(pct)}%`}
    </span>
  );
}

/** Mini colonne per le tabelle (i numeri sono già nella riga). */
export function MiniBars({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  return (
    <span role="img" aria-label={label} className="flex h-6 w-24 items-end gap-px">
      {values.map((v, i) => (
        <span key={i} className={`flex-1 rounded-t-[1px] ${v ? "bg-viz/80" : "bg-line-strong"}`} style={{ height: v ? `${Math.max(12, (v / max) * 100)}%` : 1 }} />
      ))}
    </span>
  );
}
