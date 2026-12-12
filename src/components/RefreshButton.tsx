"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function RefreshButton() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "err">("idle");
  const [msg, setMsg] = useState("");
  async function go() {
    setState("busy");
    setMsg("");
    try {
      const r = await fetch("/api/collect", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? r.status);
      if (j.skipped) setMsg("Un controllo è già in corso");
      setState("idle");
      router.refresh();
    } catch (e) {
      setState("err");
      setMsg(String(e));
    }
  }
  return (
    <span className="inline-flex items-center gap-3">
      <button onClick={go} disabled={state === "busy"} className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10 disabled:opacity-50">
        {state === "busy" ? "Controllo in corso… (30–60 s)" : "Aggiorna ora"}
      </button>
      {msg && <span className="text-xs text-neutral-400">{msg}</span>}
    </span>
  );
}
