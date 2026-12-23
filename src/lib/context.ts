import * as tls from "node:tls";
import { q } from "./db";
import * as V from "./vercel";
import * as G from "./github";
import { npmLatest } from "./npm";
import { once } from "./util";
import type { EnvMeta } from "./types";

export interface ExpRow {
  id: number;
  source: string;
  ref: string;
  project_id: string | null;
  project_name: string | null;
  kind: string;
  service: string | null;
  env_var: string | null;
  expires_on: string | null;
  never: boolean;
  renew_url: string | null;
  note: string | null;
  env_updated_at: string | null;
  /** Stato noto della chiave: "disattivata" (🔴) o "da-verificare" (🟡). */
  status: string | null;
}

/** Dati condivisi da tutti i progetti in un giro di raccolta. */
export interface RunShared {
  now: Date;
  expirations: ExpRow[];
}

export interface SiteProbe {
  url: string;
  status: number | null;
  ms: number;
  finalUrl: string | null;
  html: string;
  error: string | null;
  /** Protetto da Vercel Authentication: non verificabile dall'esterno. */
  protected: boolean;
  /** Header x-vercel-error (es. DEPLOYMENT_PAUSED, DEPLOYMENT_NOT_FOUND). */
  vercelError: string | null;
}

export interface Pkg {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  engines?: Record<string, string>;
  [k: string]: unknown;
}

export interface Ctx {
  now: Date;
  shared: RunShared;
  p: V.VProject;
  isProbe: boolean;
  owner: string | null;
  repoName: string | null;
  prodUrl: string | null;
  vercelUrl: string;
  repoUrl: string | null;
  deployments: () => Promise<V.VDeployment[]>;
  domains: () => Promise<V.VDomain[]>;
  customDomains: () => Promise<string[]>;
  envs: () => Promise<EnvMeta[]>;
  site: () => Promise<SiteProbe | null>;
  repo: () => Promise<G.GH<G.GRepo> | null>;
  pkg: () => Promise<Pkg | null>;
  /** Progetto Next.js? (framework Vercel oppure dipendenza `next` nel package.json) */
  isNext: () => Promise<boolean>;
  vercelJson: () => Promise<G.GH<string> | null>;
  readme: () => Promise<G.GH<{ name: string }> | null>;
  alerts: () => Promise<G.GH<G.GAlert[]> | null>;
  runs: () => Promise<G.GH<{ total_count: number; workflow_runs: G.GRun[] }> | null>;
  pulls: () => Promise<G.GH<G.GPull[]> | null>;
  issues: () => Promise<G.GH<G.GIssue[]> | null>;
  commit: () => Promise<G.GH<G.GCommit[]> | null>;
  latestNpm: (pkg: string) => Promise<string | null>;
  history: () => Promise<{ avgResponseMs: number | null; samples: number; avgBuildMs: number | null }>;
}

function pickProdUrl(p: V.VProject): string | null {
  const alias = p.targets?.production?.alias ?? [];
  const custom = alias.filter((a) => !a.endsWith(".vercel.app"));
  const pick = custom[0] ?? [...alias].sort((a, b) => a.length - b.length)[0] ?? p.targets?.production?.url;
  return pick ? `https://${pick}` : null;
}

function describeFetchError(e: unknown): string {
  const err = e as { name?: string; message?: string; cause?: { code?: string; message?: string } };
  if (err?.name === "TimeoutError") return "timeout > 10 s";
  const c = err?.cause?.code ?? err?.cause?.message;
  return c ? String(c) : String(err?.message ?? e);
}

/** Un solo ritentativo dopo 3 s, per non dare allarmi per un singolo intoppo di rete. */
export async function probeSite(url: string, ssoProtected: boolean): Promise<SiteProbe> {
  const first = await probeOnce(url, ssoProtected);
  if (!first.error && (first.status ?? 0) < 500) return first;
  await new Promise((r) => setTimeout(r, 3000));
  const second = await probeOnce(url, ssoProtected);
  return second;
}

async function probeOnce(url: string, ssoProtected: boolean): Promise<SiteProbe> {
  const t0 = performance.now();
  try {
    const r = await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      headers: { "User-Agent": "cruscotto-uptime/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
    const html = (await r.text()).slice(0, 600_000);
    const ms = Math.round(performance.now() - t0);
    const final = r.url || null;
    const prot =
      (r.status === 401 || r.status === 403 || (final?.includes("vercel.com/") ?? false)) &&
      (ssoProtected || /Authentication Required|vercel\.com\/sso/i.test(html) || (final?.includes("vercel.com/") ?? false));
    return { url, status: r.status, ms, finalUrl: final, html, error: null, protected: prot, vercelError: r.headers.get("x-vercel-error") };
  } catch (e) {
    return { url, status: null, ms: Math.round(performance.now() - t0), finalUrl: null, html: "", error: describeFetchError(e), protected: false, vercelError: null };
  }
}

/** Giorni al termine del certificato (negativi se già scaduto); null se non si riesce a leggerlo. */
export function sslDaysLeft(host: string): Promise<number | null> {
  return new Promise((resolve) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 8000, rejectUnauthorized: false /* serve leggere anche un certificato scaduto */ }, () => {
      const c = s.getPeerCertificate();
      s.end();
      resolve(c?.valid_to ? Math.floor((new Date(c.valid_to).getTime() - Date.now()) / 86_400_000) : null);
    });
    s.on("error", () => resolve(null));
    s.on("timeout", () => {
      s.destroy();
      resolve(null);
    });
  });
}

export function buildCtx(p: V.VProject, shared: RunShared, opts: { probeUrl?: string } = {}): Ctx {
  const isProbe = !!opts.probeUrl;
  const owner = !isProbe && p.link?.type === "github" ? (p.link.org ?? null) : null;
  const repoName = !isProbe && p.link?.type === "github" ? (p.link.repo ?? null) : null;
  const hasRepo = !!(owner && repoName);
  const prodUrl = opts.probeUrl ?? pickProdUrl(p);
  const ssoProtected = !!p.ssoProtection;

  const repo = once(async () => (hasRepo ? G.getRepo(owner!, repoName!) : null));
  const branch = async () => {
    const r = await repo();
    return r?.ok ? r.data.default_branch : (p.link?.productionBranch ?? "main");
  };
  const pkg = once(async (): Promise<Pkg | null> => {
    if (!hasRepo) return null;
    const r = await G.getFileRaw(owner!, repoName!, "package.json");
    if (!r.ok) return null;
    try {
      return JSON.parse(r.data) as Pkg;
    } catch {
      return null;
    }
  });
  const domains = once(async () => (isProbe ? [] : V.listProjectDomains(p.id)));

  return {
    now: shared.now,
    shared,
    p,
    isProbe,
    owner,
    repoName,
    prodUrl,
    vercelUrl: `https://vercel.com/${process.env.VERCEL_TEAM_SLUG ?? "papalino93-1895s-projects"}/${p.name}`,
    repoUrl: hasRepo ? `https://github.com/${owner}/${repoName}` : null,
    deployments: once(async () => (isProbe ? [] : V.listDeployments(p.id))),
    domains,
    customDomains: once(async () => (await domains()).map((d) => d.name).filter((n) => !n.endsWith(".vercel.app"))),
    envs: once(async () => (isProbe ? [] : V.listEnvMeta(p.id))),
    site: once(async () => (prodUrl ? probeSite(prodUrl, ssoProtected) : null)),
    repo,
    pkg,
    isNext: once(async () => {
      if (p.framework === "nextjs") return true;
      const j = await pkg();
      return !!(j?.dependencies?.next || j?.devDependencies?.next);
    }),
    vercelJson: once(async () => (hasRepo ? G.getFileRaw(owner!, repoName!, "vercel.json") : null)),
    readme: once(async () => (hasRepo ? G.getReadme(owner!, repoName!) : null)),
    alerts: once(async () => (hasRepo ? G.getDependabotAlerts(owner!, repoName!) : null)),
    runs: once(async () => (hasRepo ? G.getMainRuns(owner!, repoName!, await branch()) : null)),
    pulls: once(async () => (hasRepo ? G.getOpenPulls(owner!, repoName!) : null)),
    issues: once(async () => (hasRepo ? G.getOldestIssues(owner!, repoName!) : null)),
    commit: once(async () => (hasRepo ? G.getLastCommit(owner!, repoName!, await branch()) : null)),
    latestNpm: npmLatest,
    history: once(async () => {
      const rows = await q<{ avg_resp: string | null; n: string; avg_build: string | null }>(
        `SELECT avg(response_ms) FILTER (WHERE up) AS avg_resp, count(*) FILTER (WHERE up) AS n, avg(build_ms) AS avg_build
         FROM metrics WHERE project_id = $1 AND taken_at > now() - interval '30 days'`,
        [p.id],
      );
      const r = rows[0];
      return {
        avgResponseMs: r?.avg_resp ? Number(r.avg_resp) : null,
        samples: Number(r?.n ?? 0),
        avgBuildMs: r?.avg_build ? Number(r.avg_build) : null,
      };
    }),
  };
}
