import { q } from "@/lib/db";
import { getOverview } from "@/lib/queries";
import { EXP_COLUMNS, daysLeft, levelForDays } from "@/lib/expiry";
import { nonScadeDiSuo, servizio } from "@/lib/services";
import { deleteExpiration, saveExpiration, setNever } from "@/app/expirations";
import { Badge, Card, ExtLink } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import type { ExpRow } from "@/lib/context";
import type { Level } from "@/lib/types";

export const dynamic = "force-dynamic";

const KINDS = ["chiave", "dominio", "abbonamento", "piano free/trial", "token", "altro"];
const input = "rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-sm outline-none focus:border-white/40";

export default async function ScadenzePage({ searchParams }: { searchParams: Promise<{ edit?: string; progetto?: string; var?: string; err?: string }> }) {
  const sp = await searchParams;
  const o = await getOverview();
  const rows = await q<ExpRow>(`SELECT ${EXP_COLUMNS} FROM expirations ORDER BY expires_on NULLS LAST, id`);
  const projects = o.projects.filter((p) => p.id.startsWith("prj_"));

  const flagged = rows.filter((r) => r.status);
  const dated = rows.filter((r) => !r.never && r.expires_on);
  const never = rows.filter((r) => r.never);
  const edit = sp.edit ? rows.find((r) => r.id === Number(sp.edit) && r.source === "manual") : undefined;

  // Chiavi presenti su Vercel che non hanno ancora una scadenza registrata (né "non scade").
  const undated = projects.flatMap((p) =>
    p.inv.envs
      .filter((e) => !nonScadeDiSuo(e.key) && !rows.some((r) => r.env_var === e.key && (r.project_id === p.id || r.project_name === p.inv.name)))
      .map((e) => ({ p, key: e.key })),
  );
  const levelOf = (r: ExpRow): Level => levelForDays(daysLeft(r.expires_on!)) ?? "green";

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Scadenze</h1>
        <p className="text-sm text-neutral-400">Chiavi, token, domini, abbonamenti. Soglie: 🔵 60 giorni · 🟡 30 · 🔴 7 e scadute. Salvate nel database, non nei repo.</p>
      </header>
      {sp.err && <p className="text-sm text-red-300">Indica una data oppure spunta “non scade”.</p>}

      {flagged.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-medium">Chiavi con problemi ({flagged.length})</h2>
          <ul className="flex flex-col gap-2">
            {flagged.map((r) => (
              <li key={r.id}>
                <Card className={`p-3 text-sm ${r.status === "disattivata" ? "border-red-500/40" : "border-amber-400/40"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span><Badge level={r.status === "disattivata" ? "red" : "yellow"}>{r.status === "disattivata" ? "disattivata" : "da verificare"}</Badge> <span className="ml-2 font-medium">{[r.project_name, r.service, r.env_var].filter(Boolean).join(" · ")}</span></span>
                    <span className="flex gap-3 text-xs"><ExtLink href={r.renew_url}>Apri →</ExtLink><a href={`/scadenze?edit=${r.id}#form`} className="text-neutral-400 hover:text-white">Modifica</a></span>
                  </div>
                  {r.note && <p className="mt-1 text-xs text-neutral-400">{r.note}</p>}
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-lg font-medium">Linea del tempo ({dated.length})</h2>
        {dated.length === 0 ? (
          <Card className="p-4 text-sm text-neutral-400">Nessuna scadenza con data.</Card>
        ) : (
          <ul className="flex flex-col gap-2">
            {dated.map((r) => {
              const d = daysLeft(r.expires_on!);
              return (
                <li key={r.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge level={levelOf(r)}>{d < 0 ? `scaduta da ${-d} g` : d === 0 ? "oggi" : `tra ${d} g`}</Badge>
                      <span className="font-medium">{fmtDate(r.expires_on)}</span>
                      <span className="text-neutral-300">{[r.project_name ?? "Globale", r.service, r.env_var].filter(Boolean).join(" · ")}</span>
                      <span className="text-xs text-neutral-500">{r.source === "auto" ? "automatica" : r.kind}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <ExtLink href={r.renew_url}>Rinnova →</ExtLink>
                      {r.source === "manual" && (
                        <>
                          <a href={`/scadenze?edit=${r.id}`} className="text-neutral-400 hover:text-white">Modifica</a>
                          <form action={deleteExpiration}><input type="hidden" name="id" value={r.id} /><button className="text-neutral-500 hover:text-red-300">Elimina</button></form>
                        </>
                      )}
                    </div>
                    {r.note && <p className="w-full text-xs text-neutral-500">{r.note}</p>}
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-medium">Chiavi senza data ({undated.length})</h2>
        {undated.length === 0 ? (
          <Card className="p-4 text-sm text-neutral-400">Ogni chiave ha una scadenza o è segnata “non scade”.</Card>
        ) : (
          <ul className="flex flex-col gap-2">
            {undated.map(({ p, key }) => (
              <li key={`${p.id}:${key}`}>
                <Card className="flex flex-wrap items-center justify-between gap-3 border-sky-400/30 p-3 text-sm">
                  <div><span className="font-medium">{p.inv.name}</span> <span className="text-neutral-500">·</span> <code>{key}</code> <span className="text-xs text-neutral-500">{servizio(key)}</span></div>
                  <div className="flex items-center gap-3">
                    <a href={`/scadenze?progetto=${encodeURIComponent(p.inv.name)}&var=${key}#form`} className="text-xs text-sky-300 hover:underline">Indica la data</a>
                    <form action={setNever}>
                      <input type="hidden" name="project" value={p.inv.name} /><input type="hidden" name="projectId" value={p.id} />
                      <input type="hidden" name="env_var" value={key} /><input type="hidden" name="service" value={servizio(key)} />
                      <button className="rounded border border-white/15 px-2 py-1 text-xs hover:bg-white/10">Non scade</button>
                    </form>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="form">
        <h2 className="mb-2 text-lg font-medium">{edit ? "Modifica scadenza" : "Aggiungi scadenza"}</h2>
        <Card className="p-4">
          <form action={saveExpiration} className="grid gap-3 sm:grid-cols-2">
            {edit && <input type="hidden" name="id" value={edit.id} />}
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Progetto
              <select name="project" defaultValue={edit?.project_name ?? sp.progetto ?? ""} className={input}>
                <option value="">Globale</option>
                {projects.map((p) => <option key={p.id} value={p.inv.name}>{p.inv.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Tipo
              <select name="kind" defaultValue={edit?.kind ?? "chiave"} className={input}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Servizio
              <input name="service" defaultValue={edit?.service ?? (sp.var ? servizio(sp.var) : "")} placeholder="es. Brevo" className={input} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Variabile collegata
              <input name="env_var" defaultValue={edit?.env_var ?? sp.var ?? ""} placeholder="es. BREVO_API_KEY" className={input} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Data di scadenza
              <input name="expires_on" type="date" defaultValue={edit?.expires_on ?? ""} className={input} />
            </label>
            <label className="flex items-end gap-2 pb-1.5 text-sm text-neutral-300">
              <input name="never" type="checkbox" defaultChecked={edit?.never ?? false} /> Non scade
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Link per rinnovarla
              <input name="renew_url" type="url" defaultValue={edit?.renew_url ?? ""} placeholder="https://…" className={input} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Stato noto della chiave
              <select name="status" defaultValue={edit?.status ?? ""} className={input}>
                <option value="">Nessuno (si guarda solo la data)</option>
                <option value="da-verificare">Da verificare</option>
                <option value="disattivata">Disattivata</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-400">Nota
              <input name="note" defaultValue={edit?.note ?? ""} className={input} />
            </label>
            <div className="sm:col-span-2"><button className="rounded-lg bg-white px-4 py-1.5 text-sm font-medium text-black hover:bg-neutral-200">Salva</button></div>
          </form>
        </Card>
      </section>

      {never.length > 0 && (
        <details className="text-sm text-neutral-400">
          <summary className="cursor-pointer">{never.length} chiavi segnate “non scade”</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {never.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 border-b border-white/5 py-1">
                <span>{r.project_name} · <code>{r.env_var}</code></span>
                {r.source === "manual" && <a href={`/scadenze?edit=${r.id}#form`} className="text-xs text-neutral-500 hover:text-white">Modifica</a>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
