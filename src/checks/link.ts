import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🔴 Progetto Vercel senza repo GitHub collegato. (Il caso inverso è in global.ts.) */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe) return [];
  if (!ctx.owner || !ctx.repoName) {
    return [{
      key: "link:repo", level: "red", rank: 1,
      title: "Progetto Vercel senza repo GitHub collegato",
      action: "Collega il repo (Vercel → Settings → Git) oppure, se il progetto è morto, eliminalo.",
      link: `${ctx.vercelUrl}/settings/git`,
    }];
  }
  const out: CheckResult[] = [];
  if (!(await ctx.isNext())) {
    out.push({
      key: "meta:not-next", level: "blue",
      title: "Non è un progetto Next.js",
      action: "Il cruscotto è pensato per Next.js: i controlli su CSS e versioni di Next sono saltati. Silenzia se va bene così.",
      link: ctx.vercelUrl,
    });
  }
  return [...out, { key: "link:repo", level: "green", title: `Collegato a ${ctx.owner}/${ctx.repoName}` }];
}
