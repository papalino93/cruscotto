"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, ensureSchema } from "@/lib/db";
import { requireSession } from "./actions";

const str = (f: FormData, k: string) => (String(f.get(k) ?? "").trim() || null);

/** Torna a Scadenze mantenendo la scheda e il filtro per progetto da cui si era partiti. */
function back(f: FormData, extra: Record<string, string> = {}): string {
  const vista = str(f, "ret_vista");
  const filtro = str(f, "ret_progetto");
  const qs = new URLSearchParams({ ...(vista && vista !== "prossime" ? { vista } : {}), ...(filtro ? { progetto: filtro } : {}), ...extra }).toString();
  return `/scadenze${qs ? `?${qs}` : ""}`;
}

/** Riferimento univoco "progetto:VARIABILE"; se è già di un'altra riga (variabile cambiata in passato) se ne crea uno nuovo. */
async function freeRef(projectName: string | null, envVar: string, id = 0): Promise<string> {
  const ref = `${projectName ?? "globale"}:${envVar}`;
  const taken = await q(`SELECT id FROM expirations WHERE source = 'manual' AND ref = $1 AND id <> $2`, [ref, id]);
  return taken.length ? `${ref}#${Date.now()}` : ref;
}

export async function saveExpiration(formData: FormData) {
  await requireSession();
  await ensureSchema();
  const id = Number(formData.get("id") ?? 0);
  const projectName = str(formData, "project");
  const never = formData.get("never") === "on";
  const date = str(formData, "expires_on");
  const envVar = str(formData, "env_var");
  const kind = str(formData, "kind") ?? "chiave";
  const service = str(formData, "service");
  const renew = str(formData, "renew_url");
  const note = str(formData, "note");
  const status = str(formData, "status");
  // Si torna al modulo con quanto già scritto (e l'id, se era una modifica).
  const retry = (err: string) => {
    const keep: Record<string, string> = { err };
    if (id) keep.edit = String(id);
    for (const [k, v] of [["project", projectName], ["kind", kind], ["service", service], ["env_var", envVar], ["renew_url", renew], ["note", note], ["expires_on", date], ["status", status], ["never", never ? "1" : null]] as const) if (v) keep[`f_${k}`] = v;
    redirect(`${back(formData, keep)}#form`);
  };
  if (!never && !date && !status) retry("data"); // serve una data, "non scade" oppure uno stato
  if (envVar) {
    const dup = await q(`SELECT id FROM expirations WHERE source = 'manual' AND env_var = $1 AND project_name IS NOT DISTINCT FROM $2::text AND id <> $3`, [envVar, projectName, id]);
    if (dup.length) retry("doppia");
  }
  const projectId = projectName
    ? ((await q<{ id: string }>(`SELECT id FROM projects WHERE name = $1 ORDER BY active DESC, last_seen_at DESC LIMIT 1`, [projectName]))[0]?.id ?? null)
    : null;
  const expires = never ? null : date;
  if (id) {
    await q(
      `UPDATE expirations SET project_id = $2, project_name = $3, kind = $4, service = $5, env_var = $6, expires_on = $7::date, never = $8,
         renew_url = $9, note = $10, status = $11, ref = coalesce($12, ref), env_updated_at = now(), updated_at = now() WHERE id = $1 AND source = 'manual'`,
      [id, projectId, projectName, kind, service, envVar, expires, never, renew, note, status, envVar ? await freeRef(projectName, envVar, id) : null],
    );
  } else {
    const ref = envVar ? await freeRef(projectName, envVar) : `m:${Date.now()}`;
    await q(
      `INSERT INTO expirations (source, ref, project_id, project_name, kind, service, env_var, expires_on, never, renew_url, note, status, env_updated_at)
       VALUES ('manual', $1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10, $11, now())
       ON CONFLICT (source, ref) DO UPDATE SET project_id = $2, project_name = $3, kind = $4, service = $5, expires_on = $7::date, never = $8,
         renew_url = $9, note = $10, status = $11, env_updated_at = now(), updated_at = now()`,
      [ref, projectId, projectName, kind, service, envVar, expires, never, renew, note, status],
    );
  }
  revalidatePath("/", "layout");
  redirect(back(formData));
}

export async function setNever(formData: FormData) {
  await requireSession();
  await ensureSchema();
  const projectName = str(formData, "project");
  const projectId = str(formData, "projectId");
  const envVar = str(formData, "env_var");
  const service = str(formData, "service");
  if (!projectName || !envVar) return;
  // Se c'è già una riga per questa chiave la si aggiorna: un doppio clic non deve crearne due.
  const done = await q(
    `UPDATE expirations SET never = true, expires_on = NULL, status = NULL, env_updated_at = now(), updated_at = now()
     WHERE source = 'manual' AND env_var = $1 AND project_name = $2 RETURNING id`,
    [envVar, projectName],
  );
  if (!done.length) {
    await q(
      `INSERT INTO expirations (source, ref, project_id, project_name, kind, service, env_var, never, env_updated_at)
       VALUES ('manual', $1, $2, $3, 'chiave', $4, $5, true, now()) ON CONFLICT (source, ref) DO NOTHING`,
      [await freeRef(projectName, envVar), projectId, projectName, service, envVar],
    );
  }
  revalidatePath("/", "layout");
}

export async function deleteExpiration(formData: FormData) {
  await requireSession();
  const id = Number(formData.get("id"));
  if (id) await q(`DELETE FROM expirations WHERE id = $1 AND source = 'manual'`, [id]);
  revalidatePath("/", "layout");
}
