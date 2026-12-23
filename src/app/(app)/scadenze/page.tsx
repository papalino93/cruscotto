import Link from "next/link";
import { q } from "@/lib/db";
import { getOverview } from "@/lib/queries";
import { EXP_COLUMNS, daysLeft, levelForDays } from "@/lib/expiry";
import { nonScadeDiSuo, servizio } from "@/lib/services";
import { saveExpiration, setNever } from "@/app/expirations";
import { Card, Empty, ExtLink, Kbd, LEVEL_STYLE, PageHeader, StatusIcon, StatusPill, btn, field } from "@/components/ui";
import { DeleteButton } from "@/components/DeleteButton";
import type { ExpRow } from "@/lib/context";
import type { Level } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scadenze" };

const KINDS = ["chiave", "dominio", "abbonamento", "piano free/trial", "token", "altro"];
type SP = { edit?: string; progetto?: string; var?: string; err?: string; vista?: string; nuova?: string; f_project?: string; f_kind?: string; f_service?: string; f_env_var?: string; f_renew_url?: string; f_note?: string; f_expires_on?: string; f_status?: string; f_never?: string };

export default async function ScadenzePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  // Un parametro ripetuto arriva come array: si tiene il primo.
  const sp = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as SP;
  const o = await getOverview();
  const rows = await q<ExpRow>(`SELECT ${EXP_COLUMNS} FROM expirations ORDER BY expires_on NULLS LAST, id`);
  const projects = o.projects.filter((p) => p.id.startsWith("prj_"));

  // Filtro per progetto (ci si arriva dagli avvisi "chiave cambiata" / "scadenza orfana").
  // Con `var` il progetto serve solo a precompilare il modulo, non a filtrare.
  const filter = sp.var ? "" : (sp.progetto ?? "");
  const inFilter = (name: string | null) => !filter || name === filter;

  const flagged = rows.filter((r) => r.status && inFilter(r.project_name));
  const dated = rows.filter((r) => !r.never && r.expires_on && inFilter(r.project_name));
  const never = rows.filter((r) => r.never && inFilter(r.project_name));
  const edit = sp.edit ? rows.find((r) => r.id === Number(sp.edit) && r.source === "manual") : undefined;
  const formOpen = !!(edit || sp.nuova || sp.var || sp.err);

  // Chiavi presenti su Vercel che non hanno ancora una scadenza registrata (né "non scade").
  const undated = projects.flatMap((p) =>
    p.inv.envs
      .filter((e) => !nonScadeDiSuo(e.key) && !rows.some((r) => r.env_var === e.key && (r.project_id === p.id || r.project_name === p.inv.name)))
      .map((e) => ({ p, key: e.key })),
  ).filter(({ p }) => inFilter(p.inv.name));

  const tab = sp.vista === "senza-data" || sp.vista === "non-scade" ? sp.vista : "prossime";
  // Indirizzo della pagina che mantiene scheda e filtro; `extra` aggiunge il resto (modulo, modifica…).
  const href = (extra: Record<string, string> = {}, opts: { vista?: string; hash?: string } = {}) => {
    const vista = opts.vista ?? tab;
    const qs = new URLSearchParams({ ...(vista !== "prossime" ? { vista } : {}), ...(filter ? { progetto: filter } : {}), ...extra }).toString();
    return `/scadenze${qs ? `?${qs}` : ""}${opts.hash ?? ""}`;
  };
  const soon = dated.filter((r) => daysLeft(r.expires_on!) <= 30).length;
  const tabs: [string, string, number, boolean][] = [
    ["prossime", "In scadenza", dated.length, soon > 0],
    ["senza-data", "Senza data", undated.length, undated.length > 0],
    ["non-scade", "Non scadono", never.length, false],
  ];

  // Linea del tempo raggruppata per mese; le scadute in un gruppo a parte in cima.
  const groups = new Map<string, ExpRow[]>();
  for (const r of dated) {
    const d = daysLeft(r.expires_on!);
    const key = d < 0 ? "Scadute" : capitalize(new Date(`${r.expires_on}T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", year: "numeric", timeZone: "UTC" }));
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Scadenze"
        subtitle="Chiavi, token, domini e abbonamenti. Avviso a 60 giorni, da aggiornare a 30, problema a 7 e quando scadono."
        actions={!formOpen && <Link href={href({ nuova: "1" }, { hash: "#form" })} className={btn.primary}><span aria-hidden>+</span> Aggiungi scadenza</Link>}
      />

      {formOpen && (
        <section id="form" className="scroll-mt-20 rounded-xl border border-line-strong bg-surface p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-semibold text-fg">{edit ? "Modifica scadenza" : "Nuova scadenza"}</h2>
            <Link href={href()} className={btn.ghost}>Annulla</Link>
          </div>
          {sp.err && <p role="alert" className="mb-4 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{sp.err === "doppia" ? <>Esiste già una scadenza per <Kbd>{sp.f_env_var}</Kbd> su {sp.f_project ?? "Globale"}: modifica quella dall’elenco qui sotto.</> : "Indica una data, oppure spunta “Non scade”, oppure scegli uno stato."}</p>}
          <form action={saveExpiration} className="grid gap-4 sm:grid-cols-2">
            {edit && <input type="hidden" name="id" value={edit.id} />}
            <input type="hidden" name="ret_vista" value={tab} />
            {filter && <input type="hidden" name="ret_progetto" value={filter} />}
            <Field label="Progetto">
              <select name="project" defaultValue={sp.f_project ?? edit?.project_name ?? sp.progetto ?? ""} className={field}>
                <option value="">Globale (nessun progetto)</option>
                {projects.map((p) => <option key={p.id} value={p.inv.name}>{p.inv.name}</option>)}
                {/* Progetto non più su Vercel: senza questa voce il salvataggio lo sposterebbe su "Globale". */}
                {edit?.project_name && !projects.some((p) => p.inv.name === edit.project_name) && <option value={edit.project_name}>{edit.project_name} (non più su Vercel)</option>}
              </select>
            </Field>
            <Field label="Tipo">
              <select name="kind" defaultValue={sp.f_kind ?? edit?.kind ?? "chiave"} className={field}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
            </Field>
            <Field label="Servizio">
              <input name="service" defaultValue={sp.f_service ?? edit?.service ?? (sp.var ? servizio(sp.var) : "")} placeholder="es. Brevo" className={field} />
            </Field>
            <Field label="Variabile collegata">
              <input name="env_var" defaultValue={sp.f_env_var ?? edit?.env_var ?? sp.var ?? ""} placeholder="es. BREVO_API_KEY" className={`${field} font-mono`} />
            </Field>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="expires_on" className="text-xs font-medium text-muted">Data di scadenza</label>
              <div className="flex flex-wrap items-center gap-4">
                <input id="expires_on" name="expires_on" type="date" defaultValue={sp.f_expires_on ?? edit?.expires_on ?? ""} className={`${field} w-auto flex-1`} autoFocus={!!sp.var || !!sp.err} />
                <label className="flex items-center gap-2 text-sm text-fg">
                  <input name="never" type="checkbox" defaultChecked={sp.err ? sp.f_never === "1" : (edit?.never ?? false)} className="h-4 w-4 accent-[#60a5fa]" /> Non scade
                </label>
              </div>
            </div>
            <Field label="Stato noto della chiave">
              <select name="status" defaultValue={sp.f_status ?? edit?.status ?? ""} className={field}>
                <option value="">Nessuno (conta solo la data)</option>
                <option value="da-verificare">Da verificare</option>
                <option value="disattivata">Disattivata</option>
              </select>
            </Field>
            <Field label="Link per rinnovarla">
              <input name="renew_url" type="url" defaultValue={sp.f_renew_url ?? edit?.renew_url ?? ""} placeholder="https://…" className={field} />
            </Field>
            <Field label="Nota">
              <input name="note" defaultValue={sp.f_note ?? edit?.note ?? ""} placeholder="facoltativa" className={field} />
            </Field>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button className={btn.primary}>{edit ? "Salva modifiche" : "Aggiungi"}</button>
              <Link href={href()} className={btn.ghost}>Annulla</Link>
            </div>
          </form>
        </section>
      )}

      {flagged.length > 0 && (
        <section aria-label="Chiavi con problemi" className="flex flex-col gap-2">
          {flagged.map((r) => {
            const lvl: Level = r.status === "disattivata" ? "red" : "yellow";
            return (
              <div key={r.id} className={`flex gap-3 rounded-xl p-4 ring-1 ring-inset ${LEVEL_STYLE[lvl].soft} ${LEVEL_STYLE[lvl].ring}`}>
                <StatusIcon level={lvl} className="mt-0.5 h-5 w-5" />
                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">
                      {[r.project_name, r.service].filter(Boolean).join(" · ")} {r.env_var && <Kbd>{r.env_var}</Kbd>}{" "}
                      <span className={LEVEL_STYLE[lvl].text}>{r.status === "disattivata" ? "è disattivata" : "da verificare"}</span>
                    </p>
                    {r.note && <p className="mt-0.5 text-sm text-muted">{r.note}</p>}
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <ExtLink href={r.renew_url}>Apri</ExtLink>
                    {r.source === "manual" && (
                      <>
                        <Link href={href({ edit: String(r.id) }, { hash: "#form" })} className={btn.small}>Modifica</Link>
                        <DeleteButton id={r.id} label={delLabel(r)} />
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {filter && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          Solo il progetto
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-3 py-1 pl-3 pr-1 font-medium text-fg">
            {filter}
            <Link href={`/scadenze${tab !== "prossime" ? `?vista=${tab}` : ""}`} aria-label="Togli il filtro per progetto" className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-line-strong hover:text-fg">
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden><path d="m3 3 6 6M9 3 3 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </Link>
          </span>
        </p>
      )}

      <nav aria-label="Viste" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {tabs.map(([id, label, n, alert]) => (
          <Link
            key={id}
            aria-current={tab === id ? "page" : undefined}
            href={href({}, { vista: id })}
            scroll={false}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition ${tab === id ? "border-fg text-fg" : "border-transparent text-muted hover:text-fg"}`}
          >
            {label}
            <span className={`rounded-full px-1.5 py-px font-mono text-[10px] tabular-nums ${alert ? "bg-warn/15 text-warn" : "bg-surface-3 text-muted"}`}>{n}</span>
          </Link>
        ))}
      </nav>

      {tab === "prossime" &&
        (dated.length === 0 ? (
          <Empty icon={null}>{filter ? "Nessuna scadenza con data per questo progetto." : "Nessuna scadenza con data."}</Empty>
        ) : (
          <div className="flex flex-col gap-6">
            {[...groups].map(([month, items]) => (
              <section key={month}>
                <h2 className={`mb-2 text-sm font-semibold ${month === "Scadute" ? "text-bad" : "text-muted"}`}>{month}</h2>
                <Card>
                  <ul className="divide-y divide-line">
                    {items.map((r) => {
                      const d = daysLeft(r.expires_on!);
                      const lvl: Level = levelForDays(d) ?? "green";
                      return (
                        <li key={r.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                          <div className="flex w-full items-center gap-3 sm:w-60 sm:shrink-0">
                            <span className="w-14 shrink-0 text-center">
                              <span className="block text-lg font-semibold leading-none tabular-nums text-fg">{new Date(`${r.expires_on}T12:00:00Z`).getUTCDate()}</span>
                              <span className="block text-[10px] uppercase tracking-wider text-faint">{new Date(`${r.expires_on}T12:00:00Z`).toLocaleDateString("it-IT", { month: "short", timeZone: "UTC" })}</span>
                            </span>
                            <StatusPill level={lvl}>{d < 0 ? (d === -1 ? "scaduta ieri" : `scaduta da ${-d} giorni`) : d === 0 ? "scade oggi" : d === 1 ? "scade domani" : `tra ${d} giorni`}</StatusPill>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-fg">
                              <span className="font-medium">{r.service ?? r.kind}</span>
                              {r.env_var && <> <Kbd>{r.env_var}</Kbd></>}
                            </p>
                            <p className="text-xs text-faint">
                              {r.project_name ?? "Globale"} · {r.source === "auto" ? "letta in automatico" : r.kind}
                              {r.note && <> · {r.note}</>}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <ExtLink href={r.renew_url}>Rinnova</ExtLink>
                            {r.source === "manual" && (
                              <>
                                <Link href={href({ edit: String(r.id) }, { hash: "#form" })} className={btn.small}>Modifica</Link>
                                <DeleteButton id={r.id} label={delLabel(r)} />
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </section>
            ))}
          </div>
        ))}

      {tab === "senza-data" &&
        (undated.length === 0 ? (
          <Empty>{filter ? "Su questo progetto ogni chiave ha una scadenza o è segnata “non scade”." : "Ogni chiave ha una scadenza o è segnata “non scade”."}</Empty>
        ) : (
          <>
            <p className="text-sm text-muted">Chiavi trovate su Vercel senza una scadenza registrata. Indica quando scadono, o segnale come “non scade”.</p>
            <Card>
              <ul className="divide-y divide-line">
                {undated.map(({ p, key }) => (
                  <li key={`${p.id}:${key}`} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm"><Kbd>{key}</Kbd> <span className="text-muted">{servizio(key)}</span></p>
                      <p className="text-xs text-faint">{p.inv.name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href={`/scadenze?vista=senza-data&progetto=${encodeURIComponent(p.inv.name)}&var=${encodeURIComponent(key)}#form`} className={btn.small}>Indica la data</Link>
                      <form action={setNever}>
                        <input type="hidden" name="project" value={p.inv.name} />
                        <input type="hidden" name="projectId" value={p.id} />
                        <input type="hidden" name="env_var" value={key} />
                        <input type="hidden" name="service" value={servizio(key)} />
                        <button className={btn.ghost + " text-xs"}>Non scade</button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        ))}

      {tab === "non-scade" &&
        (never.length === 0 ? (
          <Empty icon={null}>Nessuna chiave segnata “non scade”.</Empty>
        ) : (
          <Card>
            <ul className="divide-y divide-line">
              {never.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <p className="min-w-0 text-sm">
                    {r.env_var ? <Kbd>{r.env_var}</Kbd> : <span className="text-fg">{r.service ?? r.kind}</span>}
                    <span className="ml-2 text-xs text-faint">{r.project_name ?? "Globale"}</span>
                  </p>
                  {r.source === "manual" && (
                    <div className="flex shrink-0 items-center gap-2">
                      <Link href={href({ edit: String(r.id) }, { hash: "#form" })} className={btn.small}>Modifica</Link>
                      <DeleteButton id={r.id} label={delLabel(r)} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

const delLabel = (r: ExpRow) => ["scadenza", r.service, r.env_var, r.project_name].filter(Boolean).join(" ");

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
