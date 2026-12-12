"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function RefreshButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [secs, setSecs] = useState(0);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  async function go() {
    setBusy(true);
    setSecs(0);
    setMsg(null);
    try {
      const r = await fetch("/api/collect", { method: "POST" });
      if (r.status === 401) {
        // sessione scaduta: si torna all'accesso
        router.push("/login");
        return;
      }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? `errore ${r.status}`);
      setMsg(j.skipped ? { text: "Un controllo era già in corso: dati aggiornati appena finisce." } : { text: "Controllo completato." });
      router.refresh();
    } catch (e) {
      setMsg({ text: `Controllo non riuscito (${e instanceof Error ? e.message : String(e)}). Riprova tra poco.`, bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex flex-col items-start gap-1.5">
      <button onClick={go} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-sm font-medium text-fg transition hover:bg-surface-3 disabled:cursor-wait disabled:opacity-80">
        <svg viewBox="0 0 16 16" className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden>
          <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {busy ? `Controllo in corso… ${secs}s` : "Aggiorna ora"}
      </button>
      <p aria-live="polite" className={`text-xs sm:absolute sm:right-0 sm:top-full sm:mt-1.5 sm:w-max sm:max-w-xs sm:text-right ${msg?.bad ? "text-bad" : "text-faint"}`}>
        {busy ? "Di solito ci vogliono 30–60 secondi." : msg?.text}
      </p>
    </div>
  );
}
