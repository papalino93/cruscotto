import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🔴 Deploy di produzione fallito: l'ultimo deploy target=production è in ERROR. */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe) return [];
  const deps = (await ctx.deployments()).filter((d) => d.target === "production");
  const last = deps[0];
  if (!last) {
    return [{ key: "deploy:prod", level: "blue", title: "Nessun deploy di produzione", action: "Il progetto non ha mai pubblicato in produzione: fai un deploy o archivialo.", link: ctx.vercelUrl }];
  }
  if (last.state === "ERROR") {
    return [{
      key: "deploy:prod", level: "red", rank: 3,
      title: "Deploy di produzione fallito",
      action: "Apri il deploy, leggi il log della build e correggi l'errore; poi fai redeploy.",
      link: `${ctx.vercelUrl}/${last.uid.replace(/^dpl_/, "")}`,
      detail: { uid: last.uid, commit: last.meta?.githubCommitMessage },
    }];
  }
  if (last.state === "BLOCKED") {
    return [{
      key: "deploy:prod", level: "red", rank: 3,
      title: "Deploy di produzione bloccato da Vercel",
      action: "Il deploy è BLOCKED (di solito l'autore del commit non è un membro riconosciuto del team: imposta git user.email = papalino93@gmail.com) oppure il progetto è in pausa. Apri il deploy per il motivo.",
      link: `${ctx.vercelUrl}/${last.uid.replace(/^dpl_/, "")}`,
    }];
  }
  if (last.state === "BUILDING" || last.state === "QUEUED") {
    const ageMin = (ctx.now.getTime() - last.created) / 60_000;
    if (ageMin > 30) {
      return [{ key: "deploy:prod", level: "red", rank: 2, title: `Deploy bloccato in "${last.state}" da ${Math.round(ageMin)} min`, action: "Probabile deploy bloccato (es. autore del commit non riconosciuto dal team): controlla su Vercel e rilancia.", link: ctx.vercelUrl }];
    }
  }
  return [{ key: "deploy:prod", level: "green", title: "Ultimo deploy di produzione riuscito" }];
}
