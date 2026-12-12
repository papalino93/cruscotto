import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE, verifyCronSecret, verifySession } from "@/lib/auth";
import { collectAll } from "@/lib/collect";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const byCron = verifyCronSecret(req);
  const bySession = !byCron && (await verifySession((await cookies()).get(COOKIE)?.value));
  if (!byCron && !bySession) return NextResponse.json({ error: "non autorizzato" }, { status: 401 });

  const url = new URL(req.url);
  // `probe` serve solo per provocare un caso rosso di prova (richiede CRON_SECRET).
  const probeUrl = byCron ? (url.searchParams.get("probe") ?? undefined) : undefined;
  const out = await collectAll({ trigger: byCron ? "cron" : "manuale", probeUrl });
  return NextResponse.json(out);
}

export const POST = handle;
export const GET = handle;
