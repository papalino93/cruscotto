export type Level = "red" | "yellow" | "blue" | "green";

export const LEVEL_ORDER: Record<Level, number> = { red: 0, yellow: 1, blue: 2, green: 3 };
export const LEVEL_LABEL: Record<Level, string> = {
  red: "Problema",
  yellow: "Da aggiornare",
  blue: "Da monitorare",
  green: "OK",
};

export interface CheckResult {
  /** Chiave stabile (usata per silenziare e per le notifiche), es. "deps:next". */
  key: string;
  level: Level;
  /** Gravità interna al livello (più alto = più grave), es. giallo forte per major indietro. */
  rank?: number;
  title: string;
  /** Cosa fare. Assente per i verdi. */
  action?: string;
  link?: string;
  detail?: Record<string, unknown>;
}

export function worst(levels: Level[]): Level {
  return levels.reduce<Level>((w, l) => (LEVEL_ORDER[l] < LEVEL_ORDER[w] ? l : w), "green");
}

export interface EnvMeta {
  key: string;
  type: string;
  targets: string[];
  updatedAt: number;
}

export interface Inventory {
  name: string;
  repo: string | null;
  prodUrl: string | null;
  domains: string[];
  createdAt: number | null;
  framework: string | null;
  nodeVersion: string | null;
  defaultBranch: string | null;
  description: string | null;
  versions: Record<string, string | null>;
  latest: Record<string, string | null>;
  lastCommit: { date: string; message: string; sha: string } | null;
  lastDeploy: { createdAt: number; state: string; durationMs: number | null; url: string; target: string | null } | null;
  envs: EnvMeta[];
  recentBuilds: { at: number; ms: number | null; state: string; target: string | null }[];
  siteMs: number | null;
  vercelUrl: string;
  repoUrl: string | null;
}
