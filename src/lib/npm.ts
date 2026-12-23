const TTL_MS = 3600_000;
const cache = new Map<string, { at: number; p: Promise<string | null> }>();

/** Ultima versione stabile su npm. In memoria per un'ora: un'istanza può vivere giorni e una lettura fallita non va tenuta. */
export function npmLatest(pkg: string): Promise<string | null> {
  const hit = cache.get(pkg);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.p;
  const p = fetch(`https://registry.npmjs.org/${pkg}/latest`, { cache: "no-store", signal: AbortSignal.timeout(10_000) })
    .then((r) => (r.ok ? (r.json() as Promise<{ version?: string }>) : null))
    .then((j) => j?.version ?? null)
    .catch(() => null);
  cache.set(pkg, { at: Date.now(), p });
  void p.then((v) => {
    if (v === null && cache.get(pkg)?.p === p) cache.delete(pkg);
  });
  return p;
}
