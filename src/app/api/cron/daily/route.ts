import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/auth";
import { collectAll } from "@/lib/collect";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Vercel Cron (Hobby: una volta al giorno) chiama questa route con "Authorization: Bearer $CRON_SECRET".
export async function GET(req: Request) {
  if (!verifyCronSecret(req)) return NextResponse.json({ error: "non autorizzato" }, { status: 401 });
  const out = await collectAll({ trigger: "giornaliero" });
  return NextResponse.json(out);
}
