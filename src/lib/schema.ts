// Schema del database. Ogni istruzione è idempotente (IF NOT EXISTS).
export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS projects (
    id text PRIMARY KEY,
    name text NOT NULL,
    repo text,
    prod_url text,
    created_at timestamptz,
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    active boolean NOT NULL DEFAULT true
  )`,
  `CREATE TABLE IF NOT EXISTS collect_runs (
    id serial PRIMARY KEY,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    ok boolean,
    error text,
    trigger text,
    project_count int
  )`,
  `CREATE TABLE IF NOT EXISTS snapshots (
    id serial PRIMARY KEY,
    run_id int NOT NULL REFERENCES collect_runs(id) ON DELETE CASCADE,
    project_id text NOT NULL,
    taken_at timestamptz NOT NULL DEFAULT now(),
    level text NOT NULL,
    inventory jsonb NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS snapshots_run_idx ON snapshots(run_id)`,
  `CREATE INDEX IF NOT EXISTS snapshots_project_idx ON snapshots(project_id, taken_at DESC)`,
  `CREATE TABLE IF NOT EXISTS check_results (
    id serial PRIMARY KEY,
    run_id int NOT NULL REFERENCES collect_runs(id) ON DELETE CASCADE,
    project_id text,
    check_key text NOT NULL,
    level text NOT NULL,
    rank int NOT NULL DEFAULT 0,
    title text NOT NULL,
    action text,
    link text,
    detail jsonb
  )`,
  `CREATE INDEX IF NOT EXISTS check_results_run_idx ON check_results(run_id)`,
  `CREATE TABLE IF NOT EXISTS metrics (
    id serial PRIMARY KEY,
    project_id text NOT NULL,
    taken_at timestamptz NOT NULL DEFAULT now(),
    up boolean,
    status int,
    response_ms int,
    build_ms int
  )`,
  `CREATE INDEX IF NOT EXISTS metrics_project_idx ON metrics(project_id, taken_at DESC)`,
  `CREATE TABLE IF NOT EXISTS mutes (
    id serial PRIMARY KEY,
    project_id text,
    check_key text NOT NULL,
    until timestamptz,
    note text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS notifications_sent (
    id serial PRIMARY KEY,
    project_id text,
    check_key text NOT NULL,
    kind text NOT NULL,
    level text,
    message text,
    sent_at timestamptz NOT NULL DEFAULT now(),
    resolved_at timestamptz
  )`,
  `CREATE INDEX IF NOT EXISTS notifications_open_idx ON notifications_sent(kind, resolved_at)`,
  `CREATE TABLE IF NOT EXISTS expirations (
    id serial PRIMARY KEY,
    source text NOT NULL DEFAULT 'manual',
    ref text NOT NULL,
    project_id text,
    project_name text,
    kind text NOT NULL DEFAULT 'chiave',
    service text,
    env_var text,
    expires_on date,
    never boolean NOT NULL DEFAULT false,
    renew_url text,
    note text,
    env_updated_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source, ref)
  )`,
  `ALTER TABLE expirations ADD COLUMN IF NOT EXISTS status text`,
];
