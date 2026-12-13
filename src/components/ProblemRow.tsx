import Link from "next/link";
import type { ResultRow } from "@/lib/queries";
import { LEVEL_LABEL, type Inventory } from "@/lib/types";
import { buildPrompt } from "@/lib/prompt";
import { ExtLink, StatusIcon, projectHref } from "./ui";
import { MuteButton } from "./MuteButton";
import { PromptButton } from "./PromptButton";

/**
 * I controlli sulle scadenze rimandano a una pagina interna: si atterra nel punto giusto
 * (modulo già compilato per una chiave nuova, elenco filtrato sul progetto negli altri casi).
 */
function ActionLink({ r, projectName }: { r: ResultRow; projectName?: string }) {
  if (!r.link) return null;
  if (!r.link.startsWith("/")) return <ExtLink href={r.link} className="min-h-8">Apri</ExtLink>;
  const cls = "inline-flex min-h-8 items-center gap-1 text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg";
  if (r.check_key.startsWith("expiry:new:") && projectName) {
    const key = r.check_key.slice("expiry:new:".length);
    return <Link href={`/scadenze?vista=senza-data&progetto=${encodeURIComponent(projectName)}&var=${encodeURIComponent(key)}#form`} className={cls}>Indica la scadenza</Link>;
  }
  return <Link href={r.link} className={cls}>Vai a Scadenze</Link>;
}

/** Una riga problema: icona di stato, cosa succede, cosa fare, link e "silenzia". */
export function ProblemRow({ r, projectName, inv = null, showProject = true }: { r: ResultRow; projectName?: string; inv?: Inventory | null; showProject?: boolean }) {
  return (
    <li className="flex gap-3 px-4 py-3.5">
      <StatusIcon level={r.level} className="mt-0.5 h-[18px] w-[18px]" title={LEVEL_LABEL[r.level]} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
          {showProject && (
            r.project_id && projectName ? (
              <Link href={projectHref(projectName)} className="-my-2 shrink-0 self-start py-2 text-xs font-medium text-muted hover:text-fg sm:my-0 sm:self-auto sm:py-0 sm:text-sm">{projectName}</Link>
            ) : (
              <span className="shrink-0 text-xs font-medium text-muted sm:text-sm">Account e token</span>
            )
          )}
          <p className="text-sm font-medium text-fg">{r.title}</p>
        </div>
        {r.action && <p className="mt-1 text-sm text-muted">{r.action}</p>}
        {r.level !== "green" && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <ActionLink r={r} projectName={projectName} />
            <MuteButton projectId={r.project_id} checkKey={r.check_key} align="left" />
            <PromptButton prompt={buildPrompt(r, inv)} />
          </div>
        )}
      </div>
    </li>
  );
}
