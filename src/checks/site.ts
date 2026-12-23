import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🔴 Sito irraggiungibile (≠200 o > 10 s) e 🔴 sito "vuoto" (HTML senza CSS di Next). */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (!ctx.prodUrl) return [];
  const s = await ctx.site();
  if (!s) return [];
  const link = s.url;
  if (s.protected) {
    return [{
      key: "site:up", level: "blue",
      title: "Sito protetto da Vercel Authentication",
      action: "Non posso verificarne l'uptime dall'esterno. Disattiva la protezione sul dominio di produzione o aggiungi un dominio custom.",
      link: `${ctx.vercelUrl}/settings/deployment-protection`,
    }];
  }
  if (s.error || s.status !== 200) {
    const paused = s.vercelError === "DEPLOYMENT_PAUSED";
    return [{
      key: "site:up", level: "red", rank: 10 /* sito giù: sempre in cima */,
      title: s.error ? `Sito irraggiungibile (${s.error})` : paused ? `Il sito risponde ${s.status}: deployment in pausa su Vercel` : `Il sito risponde ${s.status}${s.vercelError ? ` (${s.vercelError})` : ""}`,
      action: paused
        ? "Vercel ha messo in pausa il deployment (limiti o blocco): apri il progetto su Vercel, vedi il motivo e riattivalo."
        : "Apri il sito, controlla i log di runtime su Vercel e il dominio.",
      link,
      detail: { status: s.status, error: s.error, ms: s.ms },
    }];
  }
  const out: CheckResult[] = [{ key: "site:up", level: "green", title: `Sito raggiungibile (${s.ms} ms)`, link }];
  if (!(await ctx.isNext())) return out; // il controllo del CSS vale solo per Next.js
  if (!/\/_next\/static\/[^"']+\.css/.test(s.html)) {
    out.push({
      key: "site:empty", level: "red", rank: 9,
      title: "Sito \"vuoto\": nessun CSS di Next nella pagina",
      action: "Risponde 200 ma senza CSS: probabile framework preset sbagliato o build rotta. Imposta { \"framework\": \"nextjs\" } in vercel.json e rifai il deploy.",
      link,
    });
  } else {
    out.push({ key: "site:empty", level: "green", title: "La pagina carica il CSS" });
  }
  return out;
}
