import { cookies } from "next/headers";
import { COOKIE, verifySession } from "@/lib/auth";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

const MAX_BYTES = 500_000;
const none = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, max-age=600" } });

/**
 * Icona di un progetto, letta dal suo sito e servita da qui: caricata direttamente da un altro dominio il browser a volte la blocca.
 * L'indirizzo viene solo dall'ultima raccolta, mai dalla richiesta. Serve la sessione: le route /api/* si autenticano da sole.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await verifySession((await cookies()).get(COOKIE)?.value))) return new Response(null, { status: 401 });
  const { id } = await params;
  const [row] = await q<{ url: string | null }>(`SELECT inventory->>'iconUrl' AS url FROM snapshots WHERE project_id = $1 ORDER BY taken_at DESC LIMIT 1`, [id]);
  if (!row?.url?.startsWith("https://")) return none();
  try {
    const r = await fetch(row.url, { cache: "no-store", headers: { "User-Agent": "cruscotto-uptime/1.0" }, signal: AbortSignal.timeout(8_000) });
    const type = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!r.ok || !type.startsWith("image/") || Number(r.headers.get("content-length") ?? 0) > MAX_BYTES) return none();
    const body = await r.arrayBuffer();
    if (!body.byteLength || body.byteLength > MAX_BYTES) return none();
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
        // Un SVG aperto da solo non deve poter eseguire nulla sul dominio del cruscotto.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      },
    });
  } catch {
    return none();
  }
}
