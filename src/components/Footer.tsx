import { fmtDateTime } from "@/lib/format";

/** Versione e build sempre visibili: servono a capire se il sito è allineato all'ultimo rilascio. */
export function Footer() {
  const version = process.env.APP_VERSION ?? "dev";
  const commit = process.env.APP_COMMIT ?? "locale";
  const builtAt = process.env.APP_BUILT_AT;
  const repo = "https://github.com/papalino93/cruscotto";
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-4 font-mono text-[11px] text-faint">
        <span>cruscotto</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>v{version}</span>
          <span aria-hidden>·</span>
          <span>
            build{" "}
            {commit.length >= 7 && commit !== "locale" ? (
              <a href={`${repo}/commit/${commit}`} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-muted">
                {commit.slice(0, 7)}
              </a>
            ) : (
              commit
            )}
          </span>
          {builtAt && (
            <>
              <span aria-hidden>·</span>
              <span>{fmtDateTime(builtAt)}</span>
            </>
          )}
        </span>
      </div>
    </footer>
  );
}
