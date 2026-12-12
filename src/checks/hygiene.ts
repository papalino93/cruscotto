import type { Ctx } from "@/lib/context";
import type { CheckResult } from "@/lib/types";

/** 🔵 Repo senza README o senza descrizione. */
export async function run(ctx: Ctx): Promise<CheckResult[]> {
  if (ctx.isProbe || !ctx.owner) return [];
  const [repo, readme] = await Promise.all([ctx.repo(), ctx.readme()]);
  if (!repo?.ok) return [];
  const missing: string[] = [];
  if (!repo.data.description) missing.push("descrizione");
  if (readme && !readme.ok && readme.status === 404) missing.push("README");
  return [
    missing.length
      ? { key: "watch:hygiene", level: "blue", title: `Repo senza ${missing.join(" e senza ")}`, action: "Aggiungi due righe: tra un anno ti ringrazi. Silenzia se non serve.", link: ctx.repoUrl ?? undefined }
      : { key: "watch:hygiene", level: "green", title: "README e descrizione presenti" },
  ];
}
