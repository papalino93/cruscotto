import Link from "next/link";
import type { Level } from "@/lib/types";
import { LEVEL_LABEL } from "@/lib/types";

export const LEVEL_STYLE: Record<Level, { dot: string; text: string; bg: string; border: string; emoji: string }> = {
  red: { dot: "bg-red-500", text: "text-red-300", bg: "bg-red-500/10", border: "border-red-500/40", emoji: "🔴" },
  yellow: { dot: "bg-amber-400", text: "text-amber-300", bg: "bg-amber-400/10", border: "border-amber-400/40", emoji: "🟡" },
  blue: { dot: "bg-sky-400", text: "text-sky-300", bg: "bg-sky-400/10", border: "border-sky-400/40", emoji: "🔵" },
  green: { dot: "bg-emerald-500", text: "text-emerald-300", bg: "bg-emerald-500/10", border: "border-emerald-500/30", emoji: "🟢" },
};

export function Dot({ level, className = "" }: { level: Level; className?: string }) {
  return <span aria-label={LEVEL_LABEL[level]} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${LEVEL_STYLE[level].dot} ${className}`} />;
}

export function Badge({ level, children }: { level: Level; children: React.ReactNode }) {
  const s = LEVEL_STYLE[level];
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs ${s.bg} ${s.border} ${s.text}`}><Dot level={level} />{children}</span>;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-white/10 bg-white/[0.03] ${className}`}>{children}</div>;
}

export function Nav() {
  const items = [
    ["/", "Cosa devo fare"],
    ["/dipendenze", "Dipendenze"],
    ["/scadenze", "Scadenze"],
    ["/silenzia", "Silenziati"],
  ];
  return (
    <nav className="sticky top-0 z-10 border-b border-white/10 bg-neutral-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 text-sm">
        <Link href="/" className="font-semibold tracking-tight">cruscotto</Link>
        <div className="flex flex-1 gap-4 text-neutral-400">
          {items.map(([href, label]) => (
            <Link key={href} href={href} className="hover:text-white">{label}</Link>
          ))}
        </div>
        <form action="/logout" method="post"><button className="text-neutral-500 hover:text-white">Esci</button></form>
      </div>
    </nav>
  );
}

export function ExtLink({ href, children }: { href?: string | null; children: React.ReactNode }) {
  if (!href) return null;
  return <a href={href} target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">{children}</a>;
}
