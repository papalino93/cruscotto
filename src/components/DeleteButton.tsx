"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteExpiration } from "@/app/expirations";
import { btn } from "./ui";

/** "Elimina" in due passi: la cancellazione è definitiva e su telefono basta un tocco sbagliato. */
export function DeleteButton({ id, label }: { id: number; label: string }) {
  const [asking, setAsking] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const back = useRef(false);

  useEffect(() => {
    if (asking) cancel.current?.focus();
    else if (back.current) trigger.current?.focus();
    back.current = asking;
  }, [asking]);

  if (!asking) {
    return <button ref={trigger} type="button" onClick={() => setAsking(true)} className={btn.danger} aria-label={`Elimina ${label}`}>Elimina</button>;
  }
  return (
    <form action={deleteExpiration} className="flex items-center gap-1" onKeyDown={(e) => e.key === "Escape" && setAsking(false)}>
      <input type="hidden" name="id" value={id} />
      <button ref={cancel} type="button" onClick={() => setAsking(false)} className={`${btn.ghost} text-xs`}>Annulla</button>
      <Confirm label={label} />
    </form>
  );
}

function Confirm({ label }: { label: string }) {
  const { pending } = useFormStatus();
  // Attivo dopo mezzo secondo: può comparire proprio sotto il dito, e un doppio clic non deve cancellare.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setArmed(true), 500);
    return () => clearTimeout(t);
  }, []);
  return (
    <button disabled={pending || !armed} aria-label={`Sì, elimina ${label}`} className={`${btn.small} !border-bad/40 !text-bad disabled:opacity-60`}>
      {pending ? "Elimino…" : "Sì, elimina"}
    </button>
  );
}
