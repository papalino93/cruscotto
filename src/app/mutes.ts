"use server";
import { revalidatePath } from "next/cache";
import { q, ensureSchema } from "@/lib/db";
import { requireSession } from "./actions";

export async function muteAction(formData: FormData) {
  await requireSession();
  await ensureSchema();
  const projectId = String(formData.get("projectId") ?? "") || null;
  const checkKey = String(formData.get("checkKey") ?? "");
  const days = Number(formData.get("days") ?? 0);
  const note = String(formData.get("note") ?? "") || null;
  if (!checkKey) return;
  if (days > 0) {
    await q(`INSERT INTO mutes (project_id, check_key, until, note) VALUES ($1, $2, now() + make_interval(days => $3::int), $4)`, [projectId, checkKey, days, note]);
  } else {
    await q(`INSERT INTO mutes (project_id, check_key, until, note) VALUES ($1, $2, NULL, $3)`, [projectId, checkKey, note]);
  }
  revalidatePath("/", "layout");
}

export async function unmuteAction(formData: FormData) {
  await requireSession();
  const id = Number(formData.get("id"));
  if (id) await q(`DELETE FROM mutes WHERE id = $1`, [id]);
  revalidatePath("/", "layout");
}
