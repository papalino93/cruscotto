export default function Loading() {
  return (
    <div className="flex animate-pulse flex-col gap-8" aria-busy="true" aria-label="Caricamento">
      <div className="h-9 w-48 rounded-lg bg-surface-2" />
      <div className="h-24 rounded-xl bg-surface" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-44 rounded-xl bg-surface" />)}
      </div>
    </div>
  );
}
