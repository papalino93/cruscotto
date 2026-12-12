"use client";
import { useId, useState } from "react";
import { fmtDay, fmtN, fmtShort } from "@/lib/analytics-format";

type Day = { day: string; pageviews: number; visitors: number };
type Metric = "visitors" | "pageviews";
const LABEL: Record<Metric, string> = { visitors: "Visitatori", pageviews: "Visualizzazioni" };

/**
 * Colonne giornaliere (una serie alla volta, scelta col selettore): passa sopra o usa le frecce
 * per leggere il giorno; "Mostra tabella" dà gli stessi numeri senza grafico.
 */
export function DailyChart({ days, height = 160, label }: { days: Day[]; height?: number; label: string }) {
  const [metric, setMetric] = useState<Metric>("visitors");
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const id = useId();
  const values = days.map((d) => d[metric]);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const sel = active != null ? days[active] : null;
  // Asse: un solo riferimento al massimo, arrotondato a una cifra "pulita".
  const step = niceMax(max);

  if (!days.length) return null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-line-strong p-0.5 text-xs" role="group" aria-label="Misura del grafico">
          {(Object.keys(LABEL) as Metric[]).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={metric === m}
              onClick={() => setMetric(m)}
              className={`min-h-7 rounded-md px-2.5 py-1 transition ${metric === m ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}
            >
              {LABEL[m]}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted" aria-live="polite">
          {sel ? (
            <>
              <span className="font-semibold text-fg tabular-nums">{fmtN(sel[metric])}</span> {LABEL[metric].toLowerCase()} · {fmtDay(sel.day, true)}
            </>
          ) : (
            metric === "visitors" ? (
              <>
                in media <span className="font-semibold text-fg tabular-nums">{fmtN(Math.round(total / days.length))}</span> visitatori al giorno
              </>
            ) : (
              <>
                <span className="font-semibold text-fg tabular-nums">{fmtN(total)}</span> visualizzazioni in {days.length} giorni
              </>
            )
          )}
        </p>
      </div>

      {!table && (
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 text-[10px] text-faint">
            <span className="tabular-nums">{fmtShort(step)}</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div
            role="img"
            tabIndex={0}
            aria-label={`${label}: ${LABEL[metric].toLowerCase()} per giorno negli ultimi ${days.length} giorni. Usa le frecce per leggere i singoli giorni.`}
            aria-describedby={id}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const dir = e.key === "ArrowRight" ? 1 : -1;
                setActive((a) => Math.min(days.length - 1, Math.max(0, (a ?? (dir > 0 ? -1 : days.length)) + dir)));
              }
              if (e.key === "Escape") setActive(null);
            }}
            onBlur={() => setActive(null)}
            // Sul telefono il dito "esce" appena si solleva: lì il giorno resta selezionato finché non si tocca fuori.
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            className="flex items-end gap-[2px] rounded-md pt-4"
            style={{ height }}
          >
            {days.map((d, i) => {
              const v = d[metric];
              const h = v ? Math.max(3, (v / step) * (height - 16)) : 0;
              const on = active === i;
              return (
                <div key={d.day} onPointerEnter={() => setActive(i)} onClick={() => setActive(i)} className="group relative flex h-full flex-1 items-end justify-center">
                  {/* area di passaggio = tutta la colonna, più grande della barra */}
                  <span
                    className={`block w-full max-w-6 rounded-t-[4px] transition-[filter,opacity] ${v ? "bg-viz" : "bg-line-strong"} ${active != null && !on ? "opacity-45" : ""} ${on ? "brightness-125" : ""}`}
                    style={{ height: v ? h : 2 }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] text-faint">
            <span>{fmtDay(days[0].day)}</span>
            <span>{fmtDay(days[days.length - 1].day)}</span>
          </div>
        </div>
      )}

      {table && (
        <div className="scroll-thin max-h-72 overflow-y-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <caption className="sr-only">{label}: visitatori e visualizzazioni per giorno</caption>
            <thead className="sticky top-0 bg-surface-2 text-xs text-faint">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium">Giorno</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Visitatori</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Visualizzazioni</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <th scope="row" className="px-3 py-1.5 text-left font-normal text-muted">{fmtDay(d.day, true)}</th>
                  <td className="px-3 py-1.5 text-right tabular-nums text-fg">{fmtN(d.visitors)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-fg">{fmtN(d.pageviews)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" onClick={() => setTable((t) => !t)} className="mt-2 min-h-8 text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-fg" aria-expanded={table}>
        {table ? "Mostra il grafico" : "Mostra tabella"}
      </button>
      <p id={id} className="sr-only">Giorni dal {fmtDay(days[0].day)} al {fmtDay(days[days.length - 1].day)}.</p>
    </div>
  );
}

/** Massimo dell'asse: 1, 2 o 5 per una potenza di dieci, appena sopra il valore massimo. */
function niceMax(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
