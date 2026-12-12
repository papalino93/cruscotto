import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🔴 Alert Dependabot aperti critical/high. (I medium/low sono in vulns-low.ts) */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  const r = await ctx.alerts();
  if (!r) return [];
  const repoLink = ctx.repoUrl ? `${ctx.repoUrl}/security/dependabot` : undefined;
  if (!r.ok) {
    if (r.status === 403 || r.status === 404) {
      const off = /disabled/i.test(r.message);
      return [{
        key: "vuln:off", level: "blue",
        title: off ? "Dependabot alerts disattivati su questo repo" : "Il token GitHub non ha il permesso Dependabot alerts",
        action: off
          ? "Attiva Dependabot alerts (Settings → Code security): senza, nessuno ti avvisa delle vulnerabilità. Silenzia se non ti interessa."
          : "Aggiungi il permesso “Dependabot alerts: read” al token del cruscotto.",
        link: ctx.repoUrl ? `${ctx.repoUrl}/settings/security_analysis` : undefined,
      }];
    }
    return [];
  }
  const high = r.data.filter((a) => ["critical", "high"].includes(a.security_advisory.severity));
  if (high.length) {
    const crit = high.filter((a) => a.security_advisory.severity === "critical").length;
    const pk = [...new Set(high.map((a) => a.dependency.package.name))].slice(0, 4).join(", ");
    return [{
      key: "vuln:high", level: "red", rank: crit ? 3 : 2,
      title: `${high.length} vulnerabilità gravi aperte${crit ? ` (${crit} critical)` : ""}: ${pk}`,
      action: "Aggiorna i pacchetti indicati (spesso basta merge della PR di Dependabot).",
      link: repoLink,
    }];
  }
  return [{ key: "vuln:high", level: "green", title: "Nessuna vulnerabilità grave" }];
}
