import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/auth";
import { collectAll } from "@/lib/collect";
import { q } from "@/lib/db";
import { sendDailySummary } from "@/lib/notify";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Vercel Cron (Hobby: una volta al giorno) chiama questa route con "Authorization: Bearer $CRON_SECRET".
// Fa il giro completo e poi manda il riepilogo del mattino su Telegram.
export async function GET(req: Request) {
  if (!verifyCronSecret(req)) return NextResponse.json({ error: "non autorizzato" }, { status: 401 });

  // La GitHub Action (ogni 30 min) lavora come trigger "cron": se tace da ore, lo segnalo nel riepilogo.
  let staleHours: number | null = null;
  try {
    const r = await q<{ h: string | null }>(`SELECT extract(epoch FROM now() - max(finished_at)) / 3600 AS h FROM collect_runs WHERE ok AND trigger = 'cron'`);
    staleHours = r[0]?.h != null ? Number(r[0].h) : 999;
  } catch {
    /* tabella non ancora creata: nessun dato */
  }

  const out = await collectAll({ trigger: "giornaliero" });
  const summary = await sendDailySummary({ staleHours });
  return NextResponse.json({ ...out, summary });
}
