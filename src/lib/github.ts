// Client GitHub in SOLA LETTURA (token fine-grained). Ogni chiamata restituisce {ok, ...}
// invece di lanciare, così un repo problematico non rompe il giro.
const BASE = "https://api.github.com";

export type GH<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

/** Scadenza del token, letta dall'header delle risposte. */
export const ghState: { tokenExpiry: string | null; calls: number; rateRemaining: number | null } = {
  tokenExpiry: null,
  calls: 0,
  rateRemaining: null,
};

export function hasGithubToken(): boolean {
  return !!process.env.GITHUB_TOKEN;
}

async function gh<T>(path: string, raw = false): Promise<GH<T>> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return { ok: false, status: 0, message: "GITHUB_TOKEN mancante" };
  try {
    ghState.calls++;
    const r = await fetch(BASE + path, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "cruscotto",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const exp = r.headers.get("github-authentication-token-expiration");
    if (exp) ghState.tokenExpiry = exp;
    const rem = r.headers.get("x-ratelimit-remaining");
    if (rem) ghState.rateRemaining = Number(rem);
    if (!r.ok) {
      let message = `${r.status}`;
      try {
        message = ((await r.json()) as { message?: string }).message ?? message;
      } catch {}
      return { ok: false, status: r.status, message };
    }
    return { ok: true, data: (raw ? await r.text() : await r.json()) as T };
  } catch (e) {
    return { ok: false, status: -1, message: String(e) };
  }
}

export interface GRepo {
  name: string;
  full_name: string;
  default_branch: string;
  description: string | null;
  pushed_at: string;
  archived: boolean;
  fork: boolean;
  open_issues_count: number;
  html_url: string;
  private: boolean;
}

export const getRepo = (o: string, r: string) => gh<GRepo>(`/repos/${o}/${r}`);
export const listOwnerRepos = () => gh<GRepo[]>(`/user/repos?affiliation=owner&per_page=100&sort=pushed`);
export const getFileRaw = (o: string, r: string, p: string) => gh<string>(`/repos/${o}/${r}/contents/${p}`, true);
export const getReadme = (o: string, r: string) => gh<{ name: string }>(`/repos/${o}/${r}/readme`);

export interface GAlert {
  number: number;
  html_url: string;
  security_advisory: { severity: string; summary: string };
  /** scope: "development" = serve solo per sviluppare/compilare; assente se GitHub non lo sa. */
  dependency: { package: { name: string }; scope?: string | null };
}
export const getDependabotAlerts = (o: string, r: string) =>
  gh<GAlert[]>(`/repos/${o}/${r}/dependabot/alerts?state=open&per_page=100`);

export interface GRun {
  workflow_id: number;
  path?: string;
  conclusion: string | null;
  status: string;
  html_url: string;
  name: string;
  created_at: string;
}
export const getMainRuns = (o: string, r: string, branch: string) =>
  gh<{ total_count: number; workflow_runs: GRun[] }>(`/repos/${o}/${r}/actions/runs?branch=${encodeURIComponent(branch)}&per_page=50&exclude_pull_requests=true`);

export interface GPull {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  user: { login: string };
}
export const getOpenPulls = (o: string, r: string) => gh<GPull[]>(`/repos/${o}/${r}/pulls?state=open&per_page=100`);

export interface GIssue {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  pull_request?: unknown;
}
export const getOldestIssues = (o: string, r: string) =>
  gh<GIssue[]>(`/repos/${o}/${r}/issues?state=open&sort=created&direction=asc&per_page=30`);

export interface GCommit {
  sha: string;
  html_url: string;
  commit: { message: string; committer: { date: string } };
}
export const getLastCommit = (o: string, r: string, branch: string) =>
  gh<GCommit[]>(`/repos/${o}/${r}/commits?sha=${encodeURIComponent(branch)}&per_page=1`);
