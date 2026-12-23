import type { Ctx } from "@/lib/context";
import type { GAlert } from "@/lib/github";
import type { CheckResult } from "@/lib/types";

/** "17 vulnerabilità gravi aperte (4 critiche): next, sharp e altri 2" */
function describe(alerts: GAlert[], where = ""): string {
  const crit = alerts.filter((a) => a.security_advisory.severity === "critical").length;
  const names = [...new Set(alerts.map((a) => a.dependency.package.name))];
  const more = names.length - 4;
  return `${alerts.length === 1 ? "1 vulnerabilità grave aperta" : `${alerts.length} vulnerabilità gravi aperte`}${where}${crit ? ` (${crit} ${crit === 1 ? "critica" : "critiche"})` : ""}: ${names.slice(0, 4).join(", ")}${more > 0 ? ` e ${more === 1 ? "un altro" : `altri ${more}`}` : ""}`;
}

/**
 * 🔴 Alert Dependabot critical/high nei pacchetti usati dal sito · 🟡 gli stessi in pacchetti solo di sviluppo
 * (non finiscono sul sito pubblicato). Se GitHub non indica l'uso, si resta prudenti: rosso.
 * I medium/low sono in vulns-low.ts.
 */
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
  const dev = high.filter((a) => a.dependency.scope === "development");
  const live = high.filter((a) => a.dependency.scope !== "development");
  const out: CheckResult[] = [];
  if (live.length) {
    out.push({
      key: "vuln:high", level: "red", rank: live.some((a) => a.security_advisory.severity === "critical") ? 3 : 2,
      title: describe(live),
      action: "Aggiorna i pacchetti indicati (spesso basta merge della PR di Dependabot).",
      link: repoLink,
    });
  } else {
    out.push({ key: "vuln:high", level: "green", title: dev.length ? "Nessuna vulnerabilità grave nei pacchetti usati dal sito" : "Nessuna vulnerabilità grave" });
  }
  if (dev.length) {
    out.push({
      key: "vuln:dev", level: "yellow", rank: 2,
      title: describe(dev, " in strumenti di sviluppo"),
      action: "Non finiscono sul sito pubblicato: aggiornali alla prossima manutenzione (spesso basta merge della PR di Dependabot).",
      link: repoLink,
    });
  }
  return out;
}
