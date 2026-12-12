"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { muteAction } from "@/app/mutes";

const OPTS: [string, string][] = [
  ["30", "per 30 giorni"],
  ["90", "per 90 giorni"],
  ["0", "per sempre"],
];

/** "Lo so, ignora": un menu compatto. Si chiude con Esc o cliccando fuori. */
export function MuteButton({ projectId, checkKey, align = "right" }: { projectId: string | null; checkKey: string; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2 py-1 text-xs transition hover:bg-surface-3 hover:text-fg ${open ? "bg-surface-3 text-fg" : "text-faint"}`}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
          <path d="M8 2.5a3.5 3.5 0 0 0-3.5 3.5v2.5L3 11h10l-1.5-2.5V6A3.5 3.5 0 0 0 8 2.5ZM6.5 13a1.5 1.5 0 0 0 3 0M2.5 2.5l11 11" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Silenzia
      </button>
      {open && (
        <form id={id} action={muteAction} className={`absolute z-20 mt-1 w-48 rounded-lg border border-line-strong bg-surface-2 p-1 shadow-xl shadow-black/50 ${align === "right" ? "right-0" : "left-0"}`}>
          <input type="hidden" name="projectId" value={projectId ?? ""} />
          <input type="hidden" name="checkKey" value={checkKey} />
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-faint">Ignora questo avviso…</p>
          <Options />
        </form>
      )}
    </div>
  );
}

function Options() {
  const { pending } = useFormStatus();
  return (
    <>
      {OPTS.map(([v, l], i) => (
        <button key={v} name="days" value={v} disabled={pending} autoFocus={i === 0} className="block w-full rounded-md px-2.5 py-2 text-left text-sm text-fg hover:bg-surface-3 focus-visible:bg-surface-3 disabled:opacity-50">
          {l}
        </button>
      ))}
      {pending && <p role="status" className="px-2.5 py-1 text-[11px] text-faint">Salvataggio…</p>}
    </>
  );
}
