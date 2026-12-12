/** Grafici minimi in SVG (nessuna dipendenza), con valori e asse dei tempi leggibili. */

export function Spark({ values, height = 56, color = "#60a5fa", label }: { values: (number | null)[]; height?: number; color?: string; label?: string }) {
  const pts = values.map((v, i) => (v == null ? null : ([i, v] as const))).filter((x): x is readonly [number, number] => x !== null);
  if (pts.length < 5) return <p className="py-3 text-xs text-faint">Dati insufficienti: servono altri controlli.</p>;
  const w = 300;
  const max = Math.max(...pts.map((p) => p[1]));
  const min = Math.min(0, ...pts.map((p) => p[1]));
  const span = max - min || 1;
  const n = values.length - 1 || 1;
  const x = (i: number) => (i / n) * w;
  const y = (v: number) => height - 2 - ((v - min) / span) * (height - 6);
  const line = pts.map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(pts[pts.length - 1][0]).toFixed(1)},${height} L${x(pts[0][0]).toFixed(1)},${height} Z`;
  const id = `g${Math.abs(hash(label ?? "spark"))}`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label={label} className="block w-full" style={{ height }}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** Barre per durata delle build; quelle in errore in rosso. */
export function Bars({ values, height = 56, label }: { values: { v: number | null; bad?: boolean }[]; height?: number; label?: string }) {
  if (values.filter((x) => x.v != null).length < 2) return <p className="py-3 text-xs text-faint">Dati insufficienti.</p>;
  const max = Math.max(1, ...values.map((x) => x.v ?? 0));
  const w = 300;
  const bw = w / values.length;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label={label} className="block w-full" style={{ height }}>
      {values.map((x, i) => {
        const h = Math.max(2, ((x.v ?? 0) / max) * (height - 2));
        return <rect key={i} x={i * bw + bw * 0.15} y={height - h} width={Math.max(1, bw * 0.7)} height={h} rx="1.5" fill={x.bad ? "#f87171" : "#60a5fa"} opacity={x.v == null ? 0.2 : x.bad ? 1 : 0.7} />;
      })}
    </svg>
  );
}

/** Striscia di uptime: un segmento per fascia di tempo, rosso se c'è stato un fermo. */
export function UptimeStrip({ buckets, label }: { buckets: (boolean | null)[]; label?: string }) {
  if (!buckets.some((b) => b !== null)) return <p className="py-3 text-xs text-faint">Dati insufficienti.</p>;
  return (
    <div role="img" aria-label={label} className="flex h-7 items-stretch gap-[2px]">
      {buckets.map((b, i) => (
        <span key={i} className={`flex-1 rounded-[2px] ${b === null ? "bg-surface-3" : b ? "bg-ok/70" : "bg-bad"}`} />
      ))}
    </div>
  );
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
