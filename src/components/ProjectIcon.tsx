"use client";
import { useEffect, useRef, useState } from "react";

/** Icona del sito accanto al nome. Se manca o non si carica resta l'iniziale. Decorativa: il nome è sempre scritto vicino. */
export function ProjectIcon({ id, name, url, className = "h-9 w-9 text-sm" }: { id: string; name: string; url?: string | null; className?: string }) {
  // `v` cambia con l'icona, così la copia tenuta dal browser non resta vecchia.
  const src = url ? `/api/icona/${encodeURIComponent(id)}?v=${encodeURIComponent(url.slice(-60))}` : null;
  const [failed, setFailed] = useState<string | null>(null);
  const img = useRef<HTMLImageElement>(null);

  // L'errore può arrivare prima che React sia attivo: decode() distingue un'immagine rotta da una non ancora pronta.
  useEffect(() => {
    const el = img.current;
    if (!src || !el?.complete || el.naturalWidth > 0) return;
    let alive = true;
    el.decode().catch(() => alive && setFailed(src));
    return () => {
      alive = false;
    };
  }, [src]);

  return (
    <span aria-hidden className={`grid shrink-0 select-none place-items-center overflow-hidden rounded-lg border border-line bg-surface-3 font-semibold uppercase text-muted ${className}`}>
      {src && failed !== src ? (
        // eslint-disable-next-line @next/next/no-img-element -- icone piccole già pronte: nessun vantaggio dall'ottimizzazione
        <img ref={img} src={src} alt="" decoding="async" className="h-full w-full object-contain" onError={() => setFailed(src)} />
      ) : (
        ([...name][0] ?? "?")
      )}
    </span>
  );
}
