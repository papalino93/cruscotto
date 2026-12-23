"use client";
import { useEffect, useId, useRef, useState } from "react";
import { btn } from "./ui";

/** "Prompt per Claude Code": mostra il prompt già pronto; si copia solo premendo "Copia prompt". */
export function PromptButton({ prompt, label }: { prompt: string; /** Se c'è, il pulsante è in evidenza con questo testo. */ label?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const area = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => () => clearTimeout(timer.current), []);
  // Appunti non disponibili: si seleziona il testo (quando il riquadro è già a schermo) così basta Cmd/Ctrl+C.
  useEffect(() => {
    if (open && state === "fail") {
      area.current?.focus();
      area.current?.select();
    }
  }, [open, state]);

  function close() {
    setOpen(false);
    setState("idle");
    trigger.current?.focus();
  }

  async function copy() {
    let ok = false;
    setState("idle"); // così un secondo tentativo riannuncia l'esito
    try {
      await navigator.clipboard.writeText(prompt);
      ok = true;
    } catch {
      // Appunti bloccati dal browser: si copia dal testo selezionato, se il riquadro è già aperto.
      const t = area.current;
      if (t) {
        const back = document.activeElement as HTMLElement | null;
        t.focus();
        t.setSelectionRange(0, t.value.length);
        ok = document.execCommand("copy");
        if (ok) back?.focus();
      }
    }
    setState(ok ? "ok" : "fail");
    clearTimeout(timer.current);
    if (ok) timer.current = setTimeout(() => setState("idle"), 2500);
  }

  function toggle() {
    if (open) close();
    else setOpen(true);
  }

  // Pulsante e riquadro sono fratelli nella riga delle azioni: il riquadro va a capo, il pulsante resta dov'è.
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={toggle}
        onKeyDown={(e) => e.key === "Escape" && open && close()}
        className={label ? (open ? btn.secondary : btn.primary) : `inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition hover:bg-surface-3 hover:text-fg ${open ? "bg-surface-3 text-fg" : "text-faint"}`}
      >
        <svg viewBox="0 0 16 16" className={label ? "h-4 w-4" : "h-3.5 w-3.5"} aria-hidden>
          <path d="M2.5 3.5h11v9h-11zM5 6.5l2 1.5-2 1.5M8.5 10h2.5" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {label ?? <span>Prompt <span className="hidden sm:inline">per </span>Claude<span className="hidden sm:inline"> Code</span></span>}
      </button>
      <span role="status" className="sr-only">{state === "ok" ? "Prompt copiato negli appunti" : state === "fail" ? "Copia non riuscita: testo selezionato, copialo a mano" : ""}</span>
      {open && (
        <div id={id} onKeyDown={(e) => e.key === "Escape" && close()} className="mt-2 w-full rounded-lg border border-line-strong bg-surface-2 p-3">
          {/* L'esito sta sopra il testo: si vede subito, anche su telefono. */}
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <button type="button" onClick={copy} className={`${btn.primary} min-h-10 min-w-40 flex-1 sm:flex-none`}>
              <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
                <path d={state === "ok" ? "m3 8.5 3.2 3.2L13 5" : "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3"} stroke="currentColor" strokeWidth={state === "ok" ? 1.8 : 1.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {state === "ok" ? "Copiato" : "Copia prompt"}
            </button>
            <button type="button" onClick={close} className="inline-flex min-h-10 items-center px-2 text-muted hover:text-fg">Chiudi</button>
            <span className={`text-xs ${state === "fail" ? "text-warn" : "text-faint"}`}>
              {state === "fail" ? "Copia automatica non riuscita: il testo è selezionato, copialo a mano." : "Incollalo in Claude Code, nella cartella del progetto."}
            </span>
          </div>
          <textarea
            ref={area}
            readOnly
            value={prompt}
            rows={12}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Prompt per Claude Code"
            className="scroll-thin block w-full resize-y rounded-md border border-line bg-surface p-2.5 font-mono text-base leading-relaxed text-fg sm:text-xs"
          />
        </div>
      )}
    </>
  );
}
