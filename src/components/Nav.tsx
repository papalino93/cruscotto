"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Tone = "bad" | "warn" | undefined;
type Item = { href: string; label: string; short: string; icon: React.ReactNode; badge?: number; tone?: Tone };

const I = (d: string) => (
  <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
    <path d={d} stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const badgeTone = (t: Tone) => (t === "bad" ? "bg-bad/15 text-bad" : t === "warn" ? "bg-warn/15 text-warn" : "bg-surface-3 text-muted");

/** Navigazione: barra in alto su schermi larghi, barra in basso (a portata di pollice) su telefono. */
export function Nav({ problems, problemsTone }: { problems: number; problemsTone?: Tone }) {
  const path = usePathname();
  const items: Item[] = [
    { href: "/", label: "Progetti", short: "Progetti", icon: I("M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z") },
    { href: "/problemi", label: "Problemi", short: "Problemi", icon: I("M10 3 17.5 16h-15L10 3ZM10 8.5v3.5M10 14.2v.1"), badge: problems, tone: problemsTone },
    { href: "/dipendenze", label: "Dipendenze", short: "Dipend.", icon: I("M10 2.5 16.5 6v8L10 17.5 3.5 14V6L10 2.5ZM3.5 6 10 9.5 16.5 6M10 9.5v8") },
    { href: "/scadenze", label: "Scadenze", short: "Scadenze", icon: I("M4 5h12v11.5H4zM4 8.5h12M7 3v3M13 3v3") },
    { href: "/silenzia", label: "Silenziati", short: "Silenziati", icon: I("M10 3a4.5 4.5 0 0 0-4.5 4.5v3L4 13.5h12l-1.5-3v-3A4.5 4.5 0 0 0 10 3ZM8.2 16a1.9 1.9 0 0 0 3.6 0M3 3l14 14") },
  ];
  const active = (href: string) => (href === "/" ? path === "/" || path.startsWith("/progetti") : path === href || path.startsWith(`${href}/`));

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2 py-3 font-semibold tracking-tight text-fg">
            <Logo />
            cruscotto
          </Link>
          <nav aria-label="Principale" className="-mb-px hidden flex-1 gap-1 md:flex">
            {items.map((it) => {
              const on = active(it.href);
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3.5 text-sm transition ${on ? "border-fg text-fg" : "border-transparent text-muted hover:text-fg"}`}
                >
                  {it.label}
                  {!!it.badge && <span className={`rounded-full px-1.5 py-px font-mono text-[10px] font-semibold tabular-nums ${badgeTone(it.tone)}`}>{it.badge}</span>}
                </Link>
              );
            })}
          </nav>
          <form action="/logout" method="post" className="ml-auto shrink-0">
            <button className="rounded-lg px-2.5 py-1.5 text-sm text-faint transition hover:bg-surface-3 hover:text-fg">Esci</button>
          </form>
        </div>
      </header>

      <nav aria-label="Principale" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {items.map((it) => {
            const on = active(it.href);
            return (
              <li key={it.href}>
                <Link
                  href={it.href}
                  aria-current={on ? "page" : undefined}
                  aria-label={it.badge ? `${it.label}, ${it.badge} aperti` : it.label}
                  className={`relative flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${on ? "text-fg" : "text-faint active:text-fg"}`}
                >
                  {on && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-fg" />}
                  <span className="relative">
                    {it.icon}
                    {!!it.badge && (
                      <span className={`absolute -right-3 -top-1.5 min-w-4 rounded-full px-1 text-center font-mono text-[9px] font-semibold leading-4 tabular-nums ring-2 ring-bg ${it.tone === "bad" ? "bg-bad text-bg" : it.tone === "warn" ? "bg-warn text-bg" : "bg-surface-3 text-muted"}`}>
                        {it.badge > 99 ? "99+" : it.badge}
                      </span>
                    )}
                  </span>
                  {it.short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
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
