import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";
import { daysBetween } from "@/lib/util";

/** 🔵 Progetto dormiente · issue/PR aperte vecchie · commit non ancora deployati. */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe || !ctx.owner) return [];
  const out: CheckResult[] = [];

  const commit = await ctx.commit();
  const last = commit?.ok ? commit.data[0] : undefined;
  if (last) {
    const days = Math.floor(daysBetween(ctx.now, last.commit.committer.date));
    out.push(
      days > 90
        ? { key: "watch:dormant", level: "blue", title: `Progetto dormiente: nessun commit da ${days} giorni`, action: "Decidi: archiviarlo (repo + progetto Vercel) o tenerlo? Silenzia se lo tieni apposta.", link: ctx.repoUrl ?? undefined }
        : { key: "watch:dormant", level: "green", title: `Ultimo commit ${days} giorni fa` },
    );

    // Commit non deployati: l'ultimo commit su main è più recente dell'ultimo deploy di produzione.
    const prod = (await ctx.deployments()).find((d) => d.target === "production");
    if (prod && prod.state === "READY") {
      const gapMin = (new Date(last.commit.committer.date).getTime() - prod.created) / 60_000;
      out.push(
        gapMin > 20
          ? { key: "watch:undeployed", level: "blue", title: `Ultimo commit (${last.sha.slice(0, 7)}) più recente dell'ultimo deploy di produzione`, action: "Il codice su main non è in produzione: controlla se il deploy automatico si è inceppato o se è voluto.", link: last.html_url }
          : { key: "watch:undeployed", level: "green", title: "Produzione allineata all'ultimo commit" },
      );
    }
  }

  // Issue / PR aperte (le PR di Dependabot hanno un controllo a parte).
  const pulls = await ctx.pulls();
  const issues = await ctx.issues();
  if (pulls?.ok && issues?.ok) {
    const prs = pulls.data.filter((p) => p.user.login !== "dependabot[bot]");
    const iss = issues.data.filter((i) => !i.pull_request);
    const dates = [...prs, ...iss].map((x) => x.created_at).sort();
    const total = prs.length + iss.length;
    const oldest = dates[0] ? Math.floor(daysBetween(ctx.now, dates[0])) : 0;
    out.push(
      total > 0 && oldest > 30
        ? { key: "watch:issues", level: "blue", title: `${iss.length} issue e ${prs.length} PR aperte, la più vecchia da ${oldest} giorni`, action: "Chiudi o lavora le più vecchie.", link: `${ctx.repoUrl}/issues` }
        : { key: "watch:issues", level: "green", title: total ? `${iss.length} issue e ${prs.length} PR aperte (recenti)` : "Nessuna issue/PR aperta" },
    );
  }
  return out;
}
