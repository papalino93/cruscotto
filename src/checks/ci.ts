import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🔴 Ultimo workflow run su main fallito (solo se esistono GitHub Actions). */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  const r = await ctx.runs();
  if (!r || !r.ok || r.data.total_count === 0) return [];
  const last = r.data.workflow_runs.find((w) => w.status === "completed");
  if (!last) return [];
  if (last.conclusion === "failure" || last.conclusion === "timed_out") {
    return [{
      key: "ci:main", level: "red", rank: 2,
      title: `CI rossa su main (${last.name})`,
      action: "Apri l'esecuzione, leggi il log del passo fallito e correggi.",
      link: last.html_url,
    }];
  }
  return [{ key: "ci:main", level: "green", title: "CI verde su main" }];
}
