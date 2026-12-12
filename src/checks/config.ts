import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🟡 vercel.json/framework mancante · 🟡 default branch ≠ main. */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe || !ctx.owner) return [];
  const out: CheckResult[] = [];

  if (await ctx.isNext()) {
    let fromFile = false;
    const vj = await ctx.vercelJson();
    if (vj?.ok) {
      try {
        fromFile = (JSON.parse(vj.data) as { framework?: string }).framework === "nextjs";
      } catch {
        /* vercel.json non valido: ignora */
      }
    }
    if (ctx.p.framework === "nextjs" || fromFile) {
      out.push({ key: "config:framework", level: "green", title: "Framework Next.js impostato" });
    } else {
      out.push({
        key: "config:framework", level: "yellow", rank: 1,
        title: "Framework preset non impostato su Vercel",
        action: 'Aggiungi vercel.json con { "framework": "nextjs" } (altrimenti un deploy può risultare "vuoto").',
        link: ctx.repoUrl ? `${ctx.repoUrl}/new/HEAD?filename=vercel.json` : undefined,
      });
    }
  }

  const repo = await ctx.repo();
  if (repo?.ok) {
    out.push(
      repo.data.default_branch !== "main"
        ? { key: "config:branch", level: "yellow", rank: 0, title: `Il branch di default è "${repo.data.default_branch}", non "main"`, action: "Rinomina il branch in main (Settings → Branches) e aggiorna Vercel.", link: `${ctx.repoUrl}/settings/branches` }
        : { key: "config:branch", level: "green", title: "Branch di default: main" },
    );
  }
  return out;
}
