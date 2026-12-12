const cache = new Map<string, Promise<string | null>>();

/** Ultima versione stabile su npm (cache per istanza/giro). */
export function npmLatest(pkg: string): Promise<string | null> {
  let p = cache.get(pkg);
  if (!p) {
    p = fetch(`https://registry.npmjs.org/${pkg}/latest`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ version?: string }>) : null))
      .then((j) => j?.version ?? null)
      .catch(() => null);
    cache.set(pkg, p);
  }
  return p;
}
