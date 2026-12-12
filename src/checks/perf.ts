import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

const dur = (d: { ready?: number; buildingAt?: number }) => (d.ready && d.buildingAt ? d.ready - d.buildingAt : null);

/** 🔵 Build lenta · sito lento · deploy di anteprima in errore. */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe) return [];
  const out: CheckResult[] = [];
  const deps = await ctx.deployments();

  // Build lenta: durata ultima build > 2× la media degli ultimi 10 deploy precedenti.
  const built = deps.filter((d) => d.state === "READY" && dur(d) !== null);
  if (built.length >= 4) {
    const [latest, ...rest] = built;
    const prev = rest.slice(0, 10).map((d) => dur(d)!);
    const avg = prev.reduce((a, b) => a + b, 0) / prev.length;
    const ms = dur(latest)!;
    out.push(
      ms > 2 * avg && ms > 30_000
        ? { key: "watch:slow-build", level: "blue", title: `Build lenta: ${Math.round(ms / 1000)} s contro una media di ${Math.round(avg / 1000)} s`, action: "Controlla cosa è cambiato nell'ultima build (dipendenze, immagini, pagine statiche).", link: ctx.vercelUrl }
        : { key: "watch:slow-build", level: "green", title: `Durata build nella norma (${Math.round(ms / 1000)} s)` },
    );
  }

  // Sito lento: risposta attuale > 2× la media storica (servono almeno 10 campioni).
  const site = await ctx.site();
  if (site && !site.protected && !site.error && site.status === 200) {
    const h = await ctx.history();
    if (h.avgResponseMs && h.samples >= 10) {
      out.push(
        site.ms > 2 * h.avgResponseMs && site.ms > 800
          ? { key: "watch:slow-site", level: "blue", title: `Sito lento: ${site.ms} ms contro una media di ${Math.round(h.avgResponseMs)} ms`, action: "Se persiste, guarda i log di runtime e le query al database.", link: site.url }
          : { key: "watch:slow-site", level: "green", title: `Tempo di risposta nella norma (${site.ms} ms)` },
      );
    }
  }

  // Anteprime: l'ultimo deploy di preview è fallito.
  const previews = deps.filter((d) => d.target !== "production");
  if (previews[0]) {
    out.push(
      previews[0].state === "ERROR"
        ? { key: "watch:preview-error", level: "blue", title: "L'ultimo deploy di anteprima è fallito", action: "Apri il deploy di preview e leggi il log: di solito è un branch di lavoro rotto.", link: `${ctx.vercelUrl}/${previews[0].uid.replace(/^dpl_/, "")}` }
        : { key: "watch:preview-error", level: "green", title: "Ultimo deploy di anteprima riuscito" },
    );
  }
  return out;
}
