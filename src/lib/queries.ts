import { cache } from "react";
import { q } from "./db";
import { LEVEL_ORDER, worst, type Inventory, type Level } from "./types";

export interface ResultRow {
  id: number;
  project_id: string | null;
  check_key: string;
  level: Level;
  rank: number;
  title: string;
  action: string | null;
  link: string | null;
  detail: Record<string, unknown> | null;
  muted?: boolean;
  muteNote?: string | null;
}

export interface MuteRow {
  id: number;
  project_id: string | null;
  check_key: string;
  until: string | null;
  note: string | null;
  created_at: string;
}

export interface ProjectView {
  id: string;
  inv: Inventory;
  level: Level;
  results: ResultRow[];
}

export interface Overview {
  run: { id: number; finished_at: string } | null;
  projects: ProjectView[];
  globals: ResultRow[];
  counts: Record<Level, number>;
  actions: (ResultRow & { projectName: string })[];
  mutedCount: number;
}

export async function getMutes(): Promise<MuteRow[]> {
  return q<MuteRow>(`SELECT * FROM mutes WHERE until IS NULL OR until > now() ORDER BY created_at DESC`);
}

function matchMute(m: MuteRow, projectId: string | null, key: string): boolean {
  if (m.project_id !== null && m.project_id !== projectId) return false;
  return m.check_key.endsWith("*") ? key.startsWith(m.check_key.slice(0, -1)) : m.check_key === key;
}

export async function getLatestRun() {
  const r = await q<{ id: number; finished_at: string }>(
    `SELECT id, finished_at FROM collect_runs WHERE ok ORDER BY id DESC LIMIT 1`,
  );
  return r[0] ?? null;
}

/** Una sola lettura per richiesta, anche se la chiamano layout e pagina. */
export const getOverview = cache(loadOverview);

async function loadOverview(): Promise<Overview> {
  const run = await getLatestRun();
  const empty: Overview = { run: null, projects: [], globals: [], counts: { red: 0, yellow: 0, blue: 0, green: 0 }, actions: [], mutedCount: 0 };
  if (!run) return empty;

  const [snaps, results, mutes] = await Promise.all([
    q<{ project_id: string; inventory: Inventory }>(`SELECT project_id, inventory FROM snapshots WHERE run_id = $1`, [run.id]),
    q<ResultRow>(`SELECT * FROM check_results WHERE run_id = $1`, [run.id]),
    getMutes(),
  ]);

  for (const r of results) {
    const m = mutes.find((x) => matchMute(x, r.project_id, r.check_key));
    if (m && r.level !== "green") {
      r.muted = true;
      r.muteNote = m.note;
    }
  }

  const byProject = new Map<string, ResultRow[]>();
  const globals: ResultRow[] = [];
  for (const r of results) {
    if (r.project_id === null) globals.push(r);
    else byProject.set(r.project_id, [...(byProject.get(r.project_id) ?? []), r]);
  }

  const projects: ProjectView[] = snaps.map((s) => {
    const rs = (byProject.get(s.project_id) ?? []).sort(cmp);
    return { id: s.project_id, inv: s.inventory, results: rs, level: worst(rs.filter((r) => !r.muted).map((r) => r.level)) };
  });
  projects.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || sumRank(b) - sumRank(a) || a.inv.name.localeCompare(b.inv.name));

  const counts: Record<Level, number> = { red: 0, yellow: 0, blue: 0, green: 0 };
  for (const p of projects) counts[p.level]++;
  // I problemi globali (token, repo senza progetto) contano come un "progetto" a sé nei contatori solo se non verdi.
  const names = new Map(projects.map((p) => [p.id, p.inv.name]));
  const actions = [...results]
    .filter((r) => r.level !== "green" && !r.muted)
    .map((r) => ({ ...r, projectName: r.project_id ? (names.get(r.project_id) ?? "?") : "Globale" }))
    .sort(cmp);
  for (const g of globals) if (!g.muted && g.level !== "green") counts[g.level]++;
  const mutedCount = results.filter((r) => r.muted).length;
  return { run, projects, globals, counts, actions, mutedCount };
}

function sumRank(p: ProjectView) {
  return p.results.filter((r) => !r.muted && r.level === p.level).reduce((a, r) => a + r.rank + 1, 0);
}

export function cmp(a: ResultRow, b: ResultRow) {
  return LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.rank - a.rank || a.title.localeCompare(b.title);
}

export async function getProjectByName(name: string): Promise<ProjectView | null> {
  const o = await getOverview();
  return o.projects.find((p) => p.inv.name === name) ?? null;
}

export async function getHistory(projectId: string) {
  const metrics = await q<{ taken_at: string; up: boolean | null; response_ms: number | null }>(
    `SELECT taken_at, up, response_ms FROM metrics WHERE project_id = $1 AND taken_at > now() - interval '30 days' ORDER BY taken_at`,
    [projectId],
  );
  const upN = metrics.filter((m) => m.up !== null);
  const uptime = upN.length ? (upN.filter((m) => m.up).length / upN.length) * 100 : null;
  return { metrics, uptime };
}
