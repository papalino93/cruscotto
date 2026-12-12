import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";
import { parseVersion } from "@/lib/util";

// Versioni Node a fine vita (EOL): Node 20 → 30/04/2026. Aggiornare questa soglia quando una LTS scade.
export const MIN_SUPPORTED_MAJOR = 22;

/** 🟡 Node del progetto Vercel deprecato · 🟡 pin a Node vecchio in package.json (engines). */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe) return [];
  const out: CheckResult[] = [];
  const node = parseVersion(ctx.p.nodeVersion);
  const settings = `${ctx.vercelUrl}/settings/build-and-deployment`;
  if (node) {
    out.push(
      node[0] < MIN_SUPPORTED_MAJOR
        ? { key: "node:vercel", level: "yellow", rank: 2, title: `Node ${ctx.p.nodeVersion} su Vercel è a fine vita`, action: `Imposta Node ${MIN_SUPPORTED_MAJOR}.x o superiore (Settings → Build & Deployment → Node.js Version).`, link: settings }
        : { key: "node:vercel", level: "green", title: `Node ${ctx.p.nodeVersion} su Vercel` },
    );
  }
  const pkg = await ctx.pkg();
  const engines = pkg?.engines?.node;
  const eng = parseVersion(engines);
  if (engines && eng && eng[0] < MIN_SUPPORTED_MAJOR) {
    out.push({
      key: "node:engines", level: "yellow", rank: 1,
      title: `package.json fissa Node "${engines}"`,
      action: "Alza o rimuovi il vincolo engines.node: è legato a una versione di Node a fine vita.",
      link: ctx.repoUrl ? `${ctx.repoUrl}/blob/HEAD/package.json` : undefined,
    });
  }
  return out;
}
