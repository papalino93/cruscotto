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
  /** Icona dichiarata dal sito (assente negli snapshot precedenti alla v0.8). */
  iconUrl?: string | null;
  /** Vercel Web Analytics (assente negli snapshot precedenti alla v0.3). */
  analytics?: Analytics | null;
}

export interface AnalyticsRow {
  name: string;
  pageviews: number;
  visitors: number;
}

export interface Analytics {
  /** Web Analytics attivo sul progetto Vercel. */
  enabled: boolean;
  /** Quando sono stati letti i dati (ms). */
  fetchedAt: number;
  error?: string | null;
  /** Finestra dei dati: ultimi 30 giorni (YYYY-MM-DD, UTC). */
  since?: string;
  until?: string;
  /** Totali dei 30 giorni (visitatori unici sull'intero periodo). */
  period?: { pageviews: number; visitors: number };
  /** Totali da quando Web Analytics è attivo. */
  lifetime?: { pageviews: number; visitors: number };
  daily?: { day: string; pageviews: number; visitors: number }[];
  pages?: AnalyticsRow[];
  referrers?: AnalyticsRow[];
  countries?: AnalyticsRow[];
  devices?: AnalyticsRow[];
}
