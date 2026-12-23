// Client minimale per l'API Vercel. Legge solo metadati: i VALORI delle variabili d'ambiente
// non vengono mai restituiti dalle funzioni qui sotto.
import type { EnvMeta } from "./types";

const BASE = "https://api.vercel.com";

function auth() {
  const token = process.env.VERCEL_TOKEN;
  if (!token) throw new Error("VERCEL_TOKEN mancante");
  return { Authorization: `Bearer ${token}` };
}

async function vget<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const u = new URL(BASE + path);
  const team = process.env.VERCEL_TEAM_ID;
  if (team) u.searchParams.set("teamId", team);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  const r = await fetch(u, { headers: auth(), cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Vercel ${path} → ${r.status}`);
  return r.json() as Promise<T>;
}

export interface VProject {
  id: string;
  name: string;
  framework: string | null;
  nodeVersion: string | null;
  createdAt: number;
  link?: { type?: string; org?: string; repo?: string; productionBranch?: string };
  targets?: { production?: { alias?: string[]; url?: string; readyState?: string; createdAt?: number } };
  ssoProtection?: { deploymentType?: string } | null;
  webAnalytics?: { id?: string; enabledAt?: number; hasData?: boolean } | null;
}

export async function listProjects(): Promise<VProject[]> {
  const out: VProject[] = [];
  let until: number | undefined;
  for (let i = 0; i < 10; i++) {
    const r = await vget<{ projects: VProject[]; pagination?: { next?: number } }>("/v9/projects", {
      limit: 100,
      ...(until ? { until } : {}),
    });
    out.push(...r.projects);
    if (!r.pagination?.next) break;
    until = r.pagination.next;
  }
  return out;
}

export interface VDeployment {
  uid: string;
  name: string;
  url: string;
  state: string; // READY | ERROR | BLOCKED | BUILDING | QUEUED | INITIALIZING | CANCELED
  target: string | null;
  created: number;
  buildingAt?: number;
  ready?: number;
  meta?: Record<string, string>;
}

export async function listDeployments(projectId: string, limit = 25): Promise<VDeployment[]> {
  const r = await vget<{ deployments: VDeployment[] }>("/v6/deployments", { projectId, limit });
  return r.deployments;
}

export interface VDomain {
  name: string;
  verified: boolean;
  redirect?: string | null;
}

export async function listProjectDomains(projectId: string): Promise<VDomain[]> {
  const r = await vget<{ domains: VDomain[] }>(`/v9/projects/${projectId}/domains`, { limit: 100 });
  return r.domains;
}

export async function domainConfig(domain: string, projectId: string): Promise<{ misconfigured: boolean }> {
  return vget(`/v6/domains/${encodeURIComponent(domain)}/config`, { projectIdOrName: projectId });
}

/** SOLO nomi e metadati: niente `value`, mai. */
export async function listEnvMeta(projectId: string): Promise<EnvMeta[]> {
  const r = await vget<{ envs?: { key: string; type?: string; target?: string | string[]; updatedAt?: number; createdAt?: number }[] }>(
    `/v9/projects/${projectId}/env`,
  );
  const byKey = new Map<string, EnvMeta>();
  for (const e of r.envs ?? []) {
    const cur = byKey.get(e.key) ?? { key: e.key, type: e.type ?? "?", targets: [], updatedAt: 0 };
    cur.targets = [...new Set([...cur.targets, ...[].concat((e.target ?? []) as never)])];
    cur.updatedAt = Math.max(cur.updatedAt, e.updatedAt ?? e.createdAt ?? 0);
    byKey.set(e.key, cur);
  }
  return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export interface VToken {
  id: string;
  name: string;
  type?: string;
  expiresAt?: number;
  activeAt?: number;
}

export async function listTokens(): Promise<VToken[]> {
  const r = await vget<{ tokens: VToken[] }>("/v6/user/tokens");
  return r.tokens;
}

export interface VAccountDomain {
  name: string;
  boughtAt?: number | null;
  expiresAt?: number | null;
  renew?: boolean;
}

export async function listAccountDomains(): Promise<VAccountDomain[]> {
  const r = await vget<{ domains: VAccountDomain[] }>("/v5/domains", { limit: 100 });
  return r.domains;
}
