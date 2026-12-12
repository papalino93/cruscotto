import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";
import { parseVersion } from "@/lib/util";

const PKGS: [string, string][] = [
  ["next", "Next.js"],
  ["react", "React"],
  ["typescript", "TypeScript"],
  ["eslint", "ESLint"],
  ["tailwindcss", "Tailwind"],
];

/** 🟡 Versioni indietro rispetto a npm `latest` (major = giallo forte, minor = giallo). */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  const pkg = await ctx.pkg();
  if (!pkg) return [];
  const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  const out: CheckResult[] = [];
  for (const [name, label] of PKGS) {
    const range = all[name];
    if (!range) continue;
    const cur = parseVersion(range);
    const latestStr = await ctx.latestNpm(name);
    const latest = parseVersion(latestStr);
    if (!cur || !latest) continue;
    const link = ctx.repoUrl ? `${ctx.repoUrl}/blob/HEAD/package.json` : undefined;
    const parts = (range.match(/\d+/g) ?? []).length; // "^5" → solo il major è specificato: non confrontare il minor
    const curStr = parts >= 3 ? `${cur[0]}.${cur[1]}.${cur[2]}` : parts === 2 ? `${cur[0]}.${cur[1]}` : `${cur[0]}`;
    const majorsBehind = latest[0] - cur[0];
    if (majorsBehind > 0) {
      out.push({
        key: `deps:${name}`, level: "yellow", rank: 2 + Math.min(majorsBehind, 5),
        title: `${label} è ${majorsBehind} major indietro (${curStr} → ${latestStr})`,
        action: `Aggiorna ${label} alla ${latest[0]}.x: leggi la guida di migrazione e prova in un branch.`,
        link,
        detail: { current: curStr, latest: latestStr },
      });
    } else if (parts >= 2 && latest[1] > cur[1]) {
      out.push({
        key: `deps:${name}`, level: "yellow", rank: 1,
        title: `${label} ${curStr} → ${latestStr} (minor indietro)`,
        action: `Aggiorna ${label} (di solito basta \`npm i ${name}@latest\`).`,
        link,
        detail: { current: curStr, latest: latestStr },
      });
    } else {
      out.push({ key: `deps:${name}`, level: "green", title: `${label} ${curStr} aggiornato` });
    }
  }
  const tw = parseVersion(all.tailwindcss);
  if (tw && tw[0] === 3) {
    out.push({
      key: "deps:tailwind-v3", level: "yellow", rank: 0,
      title: "Tailwind è ancora alla v3",
      action: "Migrabile a v4 (npx @tailwindcss/upgrade). Silenzia se la v3 è una scelta voluta.",
      link: "https://tailwindcss.com/docs/upgrade-guide",
    });
  }
  return out;
}
