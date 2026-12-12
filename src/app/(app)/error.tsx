"use client"; // I confini d'errore devono essere Client Components
import { useEffect } from "react";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-bad/25 bg-bad/5 px-6 py-10 text-center">
      <p className="text-base font-semibold text-fg">Non riesco a caricare i dati</p>
      <p className="text-sm text-muted">Di solito è il database che non risponde per un momento. I tuoi progetti non sono stati toccati.</p>
      <button onClick={() => retry()} className="mt-2 inline-flex items-center justify-center rounded-lg bg-fg px-3.5 py-2 text-sm font-medium text-bg transition hover:bg-white">
        Riprova
      </button>
    </div>
  );
}
