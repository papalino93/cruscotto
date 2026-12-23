import Link from "next/link";
import type { Level } from "@/lib/types";
import { LEVEL_LABEL } from "@/lib/types";

/** Un solo modo di mostrare lo stato: colore + forma dell'icona + etichetta (mai solo colore). */
export const LEVEL_STYLE: Record<Level, { text: string; soft: string; ring: string; bar: string; hex: string }> = {
  red: { text: "text-bad", soft: "bg-bad/10", ring: "ring-bad/30", bar: "bg-bad", hex: "#f87171" },
  yellow: { text: "text-warn", soft: "bg-warn/10", ring: "ring-warn/30", bar: "bg-warn", hex: "#fbbf24" },
  blue: { text: "text-info", soft: "bg-info/10", ring: "ring-info/30", bar: "bg-info", hex: "#60a5fa" },
  green: { text: "text-ok", soft: "bg-ok/10", ring: "ring-ok/25", bar: "bg-ok", hex: "#34d399" },
};

export const LEVELS: Level[] = ["red", "yellow", "blue", "green"];

/** Etichette al plurale per i contatori ("3 problemi"). */
export const LEVEL_PLURAL: Record<Level, [string, string]> = {
  red: ["problema", "problemi"],
  yellow: ["da aggiornare", "da aggiornare"],
  blue: ["da monitorare", "da monitorare"],
  green: ["OK", "OK"],
};

export function StatusIcon({ level, className = "h-4 w-4", title }: { level: Level; className?: string; title?: string }) {
  const c = LEVEL_STYLE[level].text;
  const common = { className: `${className} ${c} shrink-0`, viewBox: "0 0 16 16", fill: "none", "aria-hidden": title ? undefined : true, role: title ? "img" : undefined } as const;
  return (
    <svg {...common}>
      {title && <title>{title}</title>}
      {level === "red" && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.18" />
          <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 4.5v4.25" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="8" cy="11.25" r="1" fill="currentColor" />
        </>
      )}
      {level === "yellow" && (
        <>
          <path d="M8 1.75 14.5 13.5h-13L8 1.75Z" fill="currentColor" opacity="0.18" />
          <path d="M8 1.75 14.5 13.5h-13L8 1.75Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 6v3.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="11.1" r="0.9" fill="currentColor" />
        </>
      )}
      {level === "blue" && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.15" />
          <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="8" cy="5" r="1" fill="currentColor" />
          <path d="M8 7.5v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {level === "green" && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.15" />
          <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
          <path d="m5 8.25 2 2 4-4.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export function StatusPill({ level, children, size = "sm" }: { level: Level; children?: React.ReactNode; size?: "sm" | "md" }) {
  const s = LEVEL_STYLE[level];
  const pad = size === "md" ? "gap-1.5 px-2.5 py-1 text-sm" : "gap-1 px-2 py-0.5 text-xs";
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-medium ring-1 ring-inset ${pad} ${s.soft} ${s.ring} ${s.text}`}>
      <StatusIcon level={level} className={size === "md" ? "h-4 w-4" : "h-3.5 w-3.5"} />
      {children ?? LEVEL_LABEL[level]}
    </span>
  );
}

export function Card({ children, className = "", as: Tag = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "section" | "li" | "article" }) {
  return <Tag className={`rounded-xl border border-line bg-surface ${className}`}>{children}</Tag>;
}

export function PageHeader({ title, subtitle, actions, back }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden><path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {back.label}
          </Link>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-[1.75rem]">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, count, right }: { children: React.ReactNode; count?: number; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted">
        {children}
        {count != null && <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-muted tabular-nums">{count}</span>}
      </h2>
      {right}
    </div>
  );
}

export function Empty({ children, icon = "green" }: { children: React.ReactNode; icon?: Level | null }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">
      {icon && <StatusIcon level={icon} className="h-6 w-6" />}
      {children}
    </div>
  );
}

const btnBase = "inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
export const btn = {
  primary: `${btnBase} bg-fg px-3.5 py-2 text-bg hover:bg-white`,
  secondary: `${btnBase} border border-line-strong bg-surface-2 px-3 py-2 text-fg hover:bg-surface-3`,
  ghost: `${btnBase} min-h-8 px-2 py-1 text-muted hover:bg-surface-3 hover:text-fg`,
  small: `${btnBase} min-h-8 border border-line-strong bg-surface-2 px-2.5 py-1 text-xs text-fg hover:bg-surface-3`,
  danger: `${btnBase} min-h-8 px-2 py-1 text-xs text-faint hover:bg-bad/10 hover:text-bad`,
};

// 16px su telefono: sotto, iPhone ingrandisce la pagina quando si tocca il campo.
export const field = "w-full rounded-lg border border-line-strong bg-bg px-3 py-2 text-base text-fg sm:text-sm placeholder:text-faint outline-none transition focus:border-info/60 focus:ring-2 focus:ring-info/20";

export function ExtIcon({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={className} aria-hidden>
      <path d="M4.5 2.5h5v5M9.5 2.5 3 9" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Link esterno: si apre in una nuova scheda e lo dice con l'icona ↗. */
export function ExtLink({ href, children, className = "" }: { href?: string | null; children: React.ReactNode; className?: string }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1 text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg ${className}`}>
      {children}
      <ExtIcon />
      <span className="sr-only">(si apre in una nuova scheda)</span>
    </a>
  );
}

/** Pulsante-link esterno compatto, per le barre di link rapidi. */
export function ExtButton({ href, children, className = "" }: { href?: string | null; children: React.ReactNode; className?: string }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`${btn.small} ${className}`}>
      {children}
      <ExtIcon className="h-3 w-3 text-faint" />
      <span className="sr-only">(si apre in una nuova scheda)</span>
    </a>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[0.8em] text-fg">{children}</code>;
}

export function plural(n: number, [one, many]: [string, string]) {
  return `${n} ${n === 1 ? one : many}`;
}

export function projectHref(name: string) {
  return `/progetti/${encodeURIComponent(name)}`;
}

export function Logo({ className = "h-6 w-6" }: { className?: string }) {
  // Un quadrante: tre spicchi di stato e la lancetta.
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="#171b20" />
      <path d="M5 15a7 7 0 0 1 3.2-5.9" stroke="#f87171" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M10.2 8.3a7 7 0 0 1 3.6 0" stroke="#fbbf24" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M15.8 9.1A7 7 0 0 1 19 15" stroke="#34d399" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M12 15.5 15 11" stroke="#e8eaed" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="15.5" r="1.6" fill="#e8eaed" />
    </svg>
  );
}
