import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";
import { daysBetween } from "@/lib/util";

const FAILED = ["failure", "timed_out", "startup_failure"];

/**
 * 🔴 Un workflow su main ha l'ultima esecuzione fallita (solo se esistono GitHub Actions).
 * Si guarda l'ultima esecuzione di OGNI workflow: altrimenti uno che gira spesso e passa nasconde quello rotto.
 * Annullate e saltate non sono un esito; gli aggiornamenti di Dependabot non sono CI. Un fallimento più vecchio
 * di 30 giorni conta solo se è l'esecuzione più recente in assoluto (il workflow potrebbe non esistere più).
 */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  const r = await ctx.runs();
  if (!r || !r.ok || r.data.total_count === 0) return [];
  const done = r.data.workflow_runs.filter(
    (w) => w.status === "completed" && (w.conclusion === "success" || FAILED.includes(w.conclusion ?? "")) && !w.path?.startsWith("dynamic/dependabot"),
  );
  if (!done.length) return [];
  const latest = new Map<number, (typeof done)[number]>(); // l'API li dà dal più recente
  for (const w of done) if (!latest.has(w.workflow_id)) latest.set(w.workflow_id, w);
  const failed = [...latest.values()].filter((w) => FAILED.includes(w.conclusion ?? "") && (w === done[0] || daysBetween(ctx.now, w.created_at) <= 30));
  if (failed.length) {
    return [{
      key: "ci:main", level: "red", rank: 2,
      title: `CI rossa su main (${failed.map((w) => w.name).join(", ")})`,
      action: "Apri l'esecuzione, leggi il log del passo fallito e correggi.",
      link: failed[0].html_url,
    }];
  }
  return [{ key: "ci:main", level: "green", title: "CI verde su main" }];
}
