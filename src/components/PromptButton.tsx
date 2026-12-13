"use client";
import { useEffect, useId, useRef, useState } from "react";

/** "Prompt per Claude Code": copia negli appunti il prompt già pronto e lo mostra per un'ultima lettura. */
export function PromptButton({ prompt }: { prompt: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(prompt);
      ok = true;
    } catch {
      // Appunti non disponibili: si seleziona il testo così basta Cmd/Ctrl+C.
      area.current?.focus();
      area.current?.select();
    }
    setState(ok ? "ok" : "fail");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2500);
  }

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    await copy();
  }

  return (
    <div className={open ? "w-full" : ""}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={toggle}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition hover:bg-surface-3 hover:text-fg ${open ? "bg-surface-3 text-fg" : "text-faint"}`}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
          <path d="M2.5 3.5h11v9h-11zM5 6.5l2 1.5-2 1.5M8.5 10h2.5" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Prompt per Claude Code
      </button>
      <span role="status" className="sr-only">{state === "ok" ? "Prompt copiato negli appunti" : state === "fail" ? "Copia non riuscita: selezionato, premi Cmd o Ctrl+C" : ""}</span>
      {open && (
        <div id={id} className="mt-2 w-full rounded-lg border border-line-strong bg-surface-2 p-3">
          <textarea
            ref={area}
            readOnly
            value={prompt}
            rows={12}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Prompt per Claude Code"
            className="w-full resize-y rounded-md border border-line bg-surface p-2.5 font-mono text-xs leading-relaxed text-fg"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={copy} className="inline-flex min-h-8 items-center rounded-lg bg-surface-3 px-3 py-1 text-fg hover:bg-line-strong">
              {state === "ok" ? "Copiato ✓" : "Copia"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex min-h-8 items-center text-muted hover:text-fg">Chiudi</button>
            <span className="text-xs text-faint">
              {state === "fail" ? "Copia automatica non riuscita: il testo è selezionato, premi Cmd/Ctrl+C." : "Incollalo in Claude Code, nella cartella del progetto."}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
