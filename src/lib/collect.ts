import { q, ensureSchema } from "./db";
import { buildCtx, type Ctx, type ExpRow, type RunShared } from "./context";
import { CHECKS } from "@/checks";
import * as globalChecks from "@/checks/global";
import { listProjects, type VProject } from "./vercel";
import { ghState } from "./github";
import { pool } from "./util";
import { findIcon } from "./icon";
import { EXP_COLUMNS } from "./expiry";
import { worst, type CheckResult, type Inventory } from "./types";
import { afterRun } from "./notify";
import { ANALYTICS_MANUAL_TTL_MS, ANALYTICS_TTL_MS, analyticsEnabled, fetchAnalytics } from "./analytics";
import type { Analytics } from "./types";

export interface CollectOutcome {
  skipped?: boolean;
  runId?: number;
  projects?: number;
  durationMs?: number;
  counts?: Record<string, number>;
}

async function buildInventory(ctx: Ctx, analytics: Analytics | null): Promise<Inventory> {
  const [deps, domains, envs, commit, repo, pkg, site] = await Promise.all([
    ctx.deployments().catch(() => []),
    ctx.customDomains().catch(() => []),
    ctx.envs().catch(() => []),
    ctx.commit(),
    ctx.repo(),
    ctx.pkg(),
    ctx.site(),
  ]);
  const prod = deps.find((d) => d.target === "production") ?? deps[0];
  const dur = (d: (typeof deps)[number]) => (d.ready && d.buildingAt ? d.ready - d.buildingAt : null);
  const all = { ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) };
  const names = ["next", "react", "typescript", "tailwindcss", "eslint"];
  const latestEntries = await Promise.all(names.map(async (n) => [n, all[n] ? await ctx.latestNpm(n) : null] as const));
  const c = commit?.ok ? commit.data[0] : undefined;
  return {
    name: ctx.p.name,
    repo: ctx.owner && ctx.repoName ? `${ctx.owner}/${ctx.repoName}` : null,
    prodUrl: ctx.prodUrl,
    domains,
    createdAt: ctx.p.createdAt ?? null,
    framework: ctx.p.framework ?? null,
    nodeVersion: ctx.p.nodeVersion ?? null,
    defaultBranch: repo?.ok ? repo.data.default_branch : null,
    description: repo?.ok ? repo.data.description : null,
    versions: Object.fromEntries(names.map((n) => [n, all[n] ?? null])),
    latest: Object.fromEntries(latestEntries),
    lastCommit: c ? { date: c.commit.committer.date, message: c.commit.message.split("\n")[0].slice(0, 140), sha: c.sha.slice(0, 7) } : null,
    lastDeploy: prod ? { createdAt: prod.created, state: prod.state, durationMs: dur(prod), url: `https://${prod.url}`, target: prod.target } : null,
    envs,
    recentBuilds: deps.slice(0, 15).map((d) => ({ at: d.created, ms: dur(d), state: d.state, target: d.target })),
    siteMs: site && !site.error && site.status === 200 ? site.ms : null,
    vercelUrl: ctx.vercelUrl,
    repoUrl: ctx.repoUrl,
    iconUrl: site?.html ? findIcon(site.html, site.finalUrl ?? site.url) : null,
    analytics,
  };
}

/**
 * Analytics del progetto: si riusano quelli dell'ultimo snapshot se recenti (< 3 ore, < 10 minuti con
 * "Aggiorna ora") e senza errori, altrimenti si rileggono da Vercel. Se la lettura fallisce ma c'erano
 * dati buoni, si tengono quelli con l'errore accanto: la pagina li mostra come "non aggiornati".
 */
async function analyticsFor(p: VProject, prev: Map<string, Analytics>, manual: boolean, now: Date): Promise<Analytics> {
  const old = prev.get(p.id);
  const enabled = analyticsEnabled(p);
  const ttl = manual ? ANALYTICS_MANUAL_TTL_MS : ANALYTICS_TTL_MS;
  if (old && old.enabled === enabled && !old.error && now.getTime() - old.fetchedAt < ttl) return old;
  const next = await fetchAnalytics(p, now);
  if (next.error && old?.enabled && old.daily) return { ...old, error: next.error };
  return next;
}

async function runChecks(ctx: Ctx): Promise<CheckResult[]> {
  const lists = await Promise.all(
    CHECKS.map(async (c) => {
      try {
        return await c.run(ctx);
      } catch (e) {
        return [{ key: `check-error:${c.id}`, level: "blue", title: `Controllo "${c.id}" non riuscito`, action: String(e).slice(0, 200) } as CheckResult];
      }
    }),
  );
  return lists.flat();
}

async function insertResults(runId: number, projectId: string | null, rs: CheckResult[]) {
  if (!rs.length) return;
  await q(
    `INSERT INTO check_results (run_id, project_id, check_key, level, rank, title, action, link, detail)
     SELECT $1, $2, k, l, r, t, a, li, d::jsonb
     FROM unnest($3::text[], $4::text[], $5::int[], $6::text[], $7::text[], $8::text[], $9::text[]) AS x(k, l, r, t, a, li, d)`,
    [
      runId,
      projectId,
      rs.map((r) => r.key),
      rs.map((r) => r.level),
      rs.map((r) => r.rank ?? 0),
      rs.map((r) => r.title),
      rs.map((r) => r.action ?? null),
      rs.map((r) => r.link ?? null),
      rs.map((r) => (r.detail ? JSON.stringify(r.detail) : null)),
    ],
  );
}

export async function collectAll(opts: { trigger: string; probeUrl?: string }): Promise<CollectOutcome> {
  await ensureSchema();
  const t0 = Date.now();

  const busy = await q(`SELECT id FROM collect_runs WHERE finished_at IS NULL AND started_at > now() - interval '10 minutes' LIMIT 1`);
  if (busy.length) return { skipped: true };

  const [{ id: runId }] = await q<{ id: number }>(`INSERT INTO collect_runs (trigger) VALUES ($1) RETURNING id`, [opts.trigger]);
  try {
    const expirations = await q<ExpRow>(`SELECT ${EXP_COLUMNS} FROM expirations`);
    const shared: RunShared = { now: new Date(), expirations };
    const projects = await listProjects();
    const prevAnalytics = new Map(
      (
        await q<{ project_id: string; a: Analytics | null }>(
          `SELECT DISTINCT ON (project_id) project_id, inventory->'analytics' AS a FROM snapshots
           WHERE taken_at > now() - interval '1 day' ORDER BY project_id, taken_at DESC`,
        )
      ).filter((r) => r.a).map((r) => [r.project_id, r.a!]),
    );

    const targets: { p: VProject; probeUrl?: string }[] = projects.map((p) => ({ p }));
    if (opts.probeUrl) {
      targets.push({
        p: { id: `probe:${Date.now()}`, name: "test-url-finto", framework: null, nodeVersion: null, createdAt: Date.now() },
        probeUrl: opts.probeUrl,
      });
    }

    const counts: Record<string, number> = { red: 0, yellow: 0, blue: 0, green: 0 };
    await pool(targets, 4, async ({ p, probeUrl }) => {
      const ctx = buildCtx(p, shared, { probeUrl });
      const analytics = ctx.isProbe ? null : await analyticsFor(p, prevAnalytics, opts.trigger === "manuale", shared.now);
      const [inv, results] = await Promise.all([buildInventory(ctx, analytics), runChecks(ctx)]);
      const level = worst(results.map((r) => r.level));
      counts[level]++;
      if (!ctx.isProbe) {
        await q(
          `INSERT INTO projects (id, name, repo, prod_url, created_at, last_seen_at, active)
           VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0), now(), true)
           ON CONFLICT (id) DO UPDATE SET name = $2, repo = $3, prod_url = $4, last_seen_at = now(), active = true`,
          [p.id, p.name, inv.repo, inv.prodUrl, p.createdAt ?? Date.now()],
        );
        const site = await ctx.site();
        if (site && !site.protected) {
          await q(`INSERT INTO metrics (project_id, up, status, response_ms) VALUES ($1, $2, $3, $4)`, [
            p.id,
            !site.error && site.status === 200,
            site.status,
            site.error ? null : site.ms,
          ]);
        }
      }
      await q(`INSERT INTO snapshots (run_id, project_id, level, inventory) VALUES ($1, $2, $3, $4::jsonb)`, [runId, p.id, level, JSON.stringify(inv)]);
      await insertResults(runId, p.id, results);
    });

    const globals = await globalChecks.run({ shared, projects });
    await insertResults(runId, null, globals);

    await q(`UPDATE projects SET active = false WHERE last_seen_at < now() - interval '1 hour' AND active`);
    await q(`UPDATE collect_runs SET finished_at = now(), ok = true, project_count = $2 WHERE id = $1`, [runId, targets.length]);

    await afterRun({ runId, trigger: opts.trigger, probe: !!opts.probeUrl, ghTokenExpiry: ghState.tokenExpiry });
    await prune();
    return { runId, projects: targets.length, durationMs: Date.now() - t0, counts };
  } catch (e) {
    await q(`UPDATE collect_runs SET finished_at = now(), ok = false, error = $2 WHERE id = $1`, [runId, String(e).slice(0, 500)]);
    throw e;
  }
}

/** Tiene poco storico: i risultati dettagliati 3 giorni, le metriche 35. */
async function prune() {
  await q(`DELETE FROM collect_runs WHERE started_at < now() - interval '3 days' AND id < (SELECT coalesce(max(id), 0) FROM collect_runs WHERE ok)`);
  await q(`DELETE FROM metrics WHERE taken_at < now() - interval '35 days'`);
}
