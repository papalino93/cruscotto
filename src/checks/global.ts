import type { RunShared } from "@/lib/context";
import { getFileRaw, hasGithubToken, listOwnerRepos } from "@/lib/github";
import { pool } from "@/lib/util";
import type { VProject } from "@/lib/vercel";
import type { CheckResult } from "@/lib/types";

export interface GlobalCtx {
  shared: RunShared;
  projects: VProject[];
}

/** Controlli che non appartengono a un singolo progetto. */
export async function run(g: GlobalCtx): Promise<CheckResult[]> {
  const out: CheckResult[] = [];

  if (!hasGithubToken()) {
    return [{
      key: "global:github-token", level: "red", rank: 2,
      title: "Token GitHub del cruscotto mancante",
      action: "Crea un token fine-grained di sola lettura e salvalo come GITHUB_TOKEN su Vercel: senza, i controlli GitHub sono spenti.",
      link: "https://github.com/settings/personal-access-tokens/new",
    }];
  }

  const repos = await listOwnerRepos();
  if (!repos.ok) {
    out.push({
      key: "global:github-token", level: "red", rank: 3,
      title: `Token GitHub non valido o scaduto (${repos.message})`,
      action: "Rigenera il token fine-grained (sola lettura) e aggiorna GITHUB_TOKEN su Vercel.",
      link: "https://github.com/settings/personal-access-tokens",
    });
    return out;
  }
  out.push({ key: "global:github-token", level: "green", title: "Token GitHub valido" });

  // Repo papalino93 con Next.js ma senza progetto Vercel.
  const linked = new Set(g.projects.filter((p) => p.link?.repo).map((p) => `${p.link!.org}/${p.link!.repo}`.toLowerCase()));
  const candidates = repos.data.filter((r) => !r.fork && !r.archived && !linked.has(r.full_name.toLowerCase()));
  const found = await pool(candidates, 5, async (r) => {
    const [owner, name] = r.full_name.split("/");
    const f = await getFileRaw(owner, name, "package.json");
    if (!f.ok) return null;
    try {
      const j = JSON.parse(f.data) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      return j.dependencies?.next || j.devDependencies?.next ? r : null;
    } catch {
      return null;
    }
  });
  for (const r of found) {
    if (!r) continue;
    out.push({
      key: `unlinked:${r.name}`, level: "red", rank: 1,
      title: `Repo ${r.full_name} (Next.js) senza progetto Vercel`,
      action: "Importalo su Vercel (vercel link / Add New Project) oppure archivia il repo se non serve più.",
      link: r.html_url,
    });
  }
  if (!found.some(Boolean)) out.push({ key: "unlinked:none", level: "green", title: "Ogni repo Next.js ha un progetto Vercel" });
  return out;
}
