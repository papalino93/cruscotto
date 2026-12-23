import { sslDaysLeft, type Ctx } from "@/lib/context";
import { domainConfig } from "@/lib/vercel";
import type { CheckResult } from "@/lib/types";

/** 🔴 Dominio custom con configurazione errata · 🔴 certificato SSL in scadenza (≤ 14 giorni). */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe) return [];
  const domains = await ctx.customDomains();
  const out: CheckResult[] = [];
  for (const d of domains) {
    const link = `${ctx.vercelUrl}/settings/domains`;
    try {
      const c = await domainConfig(d, ctx.p.id);
      out.push(
        c.misconfigured
          ? { key: `domain:${d}`, level: "red", rank: 8, title: `Dominio ${d} configurato male`, action: "Correggi i record DNS indicati nella pagina Domains del progetto.", link }
          : { key: `domain:${d}`, level: "green", title: `Dominio ${d} configurato bene` },
      );
    } catch {
      /* config non leggibile: non è un esito */
    }
    const days = await sslDaysLeft(d);
    if (days !== null) {
      out.push(
        days <= 14
          ? { key: `ssl:${d}`, level: "red", rank: days < 0 ? 8 : days <= 3 ? 3 : 2, title: `Certificato SSL di ${d} ${days < 0 ? "scaduto" : days === 0 ? "scade oggi" : days === 1 ? "scade domani" : `scade tra ${days} giorni`}`, action: "Verifica il rinnovo automatico del certificato su Vercel / DNS.", link }
          : { key: `ssl:${d}`, level: "green", title: `Certificato SSL di ${d} valido (${days} giorni)` },
      );
    }
  }
  return out;
}
