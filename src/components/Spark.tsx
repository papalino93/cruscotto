/** Mini grafico a linea in SVG (nessuna dipendenza). */
export function Spark({ values, height = 40, color = "#38bdf8", label }: { values: (number | null)[]; height?: number; color?: string; label?: string }) {
  const pts = values.map((v, i) => (v == null ? null : ([i, v] as const))).filter((x): x is readonly [number, number] => x !== null);
  if (pts.length < 2) return <p className="text-xs text-neutral-500">Dati insufficienti (servono più controlli)</p>;
  const w = 300;
  const max = Math.max(...pts.map((p) => p[1]));
  const min = Math.min(...pts.map((p) => p[1]));
  const span = max - min || 1;
  const n = values.length - 1 || 1;
  const d = pts.map(([i, v], k) => `${k ? "L" : "M"}${((i / n) * w).toFixed(1)},${(height - 4 - ((v - min) / span) * (height - 8)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} role="img" aria-label={label} className="h-10 w-full">
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Bars({ values, height = 40, label }: { values: { v: number | null; bad?: boolean }[]; height?: number; label?: string }) {
  const nums = values.map((x) => x.v ?? 0);
  const max = Math.max(1, ...nums);
  if (values.filter((x) => x.v != null).length < 2) return <p className="text-xs text-neutral-500">Dati insufficienti</p>;
  const w = 300;
  const bw = w / values.length;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} role="img" aria-label={label} className="h-10 w-full">
      {values.map((x, i) => {
        const h = Math.max(1, ((x.v ?? 0) / max) * (height - 2));
        return <rect key={i} x={i * bw + 1} y={height - h} width={Math.max(1, bw - 2)} height={h} fill={x.bad ? "#ef4444" : "#38bdf8"} opacity={x.v == null ? 0.2 : 0.9} />;
      })}
    </svg>
  );
}
