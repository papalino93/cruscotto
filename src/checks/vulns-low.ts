import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🟡 Alert Dependabot medium/low · 🟡 PR di Dependabot in attesa. */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  const alerts = await ctx.alerts();
  if (alerts?.ok) {
    const low = alerts.data.filter((a) => ["medium", "low"].includes(a.security_advisory.severity));
    if (low.length) {
      out.push({
        key: "vuln:low", level: "yellow", rank: 1,
        title: low.length === 1 ? "1 vulnerabilità media/bassa aperta" : `${low.length} vulnerabilità medie/basse aperte`,
        action: "Aggiorna i pacchetti coinvolti quando fai manutenzione (merge delle PR di Dependabot).",
        link: ctx.repoUrl ? `${ctx.repoUrl}/security/dependabot` : undefined,
      });
    } else {
      out.push({ key: "vuln:low", level: "green", title: "Nessuna vulnerabilità media/bassa" });
    }
  }
  const pulls = await ctx.pulls();
  if (pulls?.ok) {
    const dep = pulls.data.filter((p) => p.user.login === "dependabot[bot]");
    if (dep.length) {
      out.push({
        key: "dependabot:prs", level: "yellow", rank: 1,
        title: `${dep.length} PR di Dependabot in attesa`,
        action: "Rivedi e fai merge (se la CI è verde) o chiudi le PR.",
        link: `${ctx.repoUrl}/pulls?q=is%3Apr+is%3Aopen+author%3Aapp%2Fdependabot`,
      });
    } else {
      out.push({ key: "dependabot:prs", level: "green", title: "Nessuna PR di Dependabot in attesa" });
    }
  }
  return out;
}
