const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").replace(/&amp;/g, "&").trim();
};

/**
 * Icona dichiarata dal sito nella sua pagina, la più nitida disponibile: SVG, poi quella per iPhone (180px), poi le altre.
 * Solo indirizzi https: è un'immagine mostrata nel cruscotto. Null se il sito non ne dichiara.
 */
export function findIcon(html: string, pageUrl: string): string | null {
  if (/^https:\/\/([\w-]+\.)*vercel\.com\//.test(pageUrl)) return null; // pagina di accesso di Vercel, non il sito
  let best: { score: number; url: string } | null = null;
  for (const [tag] of html.matchAll(/<link\b[^<>]{0,2000}>/gi) /* limiti: una pagina malformata non deve bloccare la raccolta */) {
    const rel = attr(tag, "rel").toLowerCase().split(/\s+/);
    const apple = rel.includes("apple-touch-icon") || rel.includes("apple-touch-icon-precomposed");
    if (!apple && !rel.includes("icon")) continue;
    const href = attr(tag, "href");
    if (!href) continue;
    let url: URL;
    try {
      url = new URL(href, pageUrl);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.href.length > 500) continue;
    const svg = attr(tag, "type") === "image/svg+xml" || url.pathname.endsWith(".svg");
    const score = svg ? 3 : apple ? 2 : url.pathname.endsWith(".ico") ? 0 : 1;
    if (!best || score > best.score) best = { score, url: url.href };
  }
  return best?.url ?? null;
}
