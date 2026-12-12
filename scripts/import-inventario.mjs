// Importa le scadenze da inventario.md nel database (solo nomi di variabili e date: nessun valore).
// Uso: node scripts/import-inventario.mjs [percorso/inventario.md]
import fs from 'node:fs';
import { neon } from '@neondatabase/serverless';

const file = process.argv[2] ?? new URL('../inventario.md', import.meta.url).pathname;
const url = process.env.DATABASE_URL;
const token = process.env.VERCEL_TOKEN;
if (!url) { console.error('Manca DATABASE_URL'); process.exit(1); }
const sql = neon(url);

// Mappa nome progetto → id (per il collegamento con i progetti Vercel).
const ids = {};
if (token) {
  const team = process.env.VERCEL_TEAM_ID ? `&teamId=${process.env.VERCEL_TEAM_ID}` : '';
  const r = await fetch(`https://api.vercel.com/v9/projects?limit=100${team}`, { headers: { Authorization: `Bearer ${token}` } });
  for (const p of (await r.json()).projects ?? []) ids[p.name] = p.id;
}

const SERVIZI = [[/BREVO|SENDINBLUE/, 'Brevo'], [/STRIPE/, 'Stripe'], [/RESEND/, 'Resend'], [/OPENAI/, 'OpenAI'], [/ANTHROPIC|CLAUDE/, 'Anthropic'], [/GEMINI/, 'Google AI'], [/SUPABASE/, 'Supabase'], [/DATABASE_URL|POSTGRES|NEON|^PG[A-Z_]*$/, 'Database'], [/UPSTASH|REDIS|^KV_/, 'Redis/KV'], [/BLOB/, 'Vercel Blob'], [/AUTH/, 'Auth'], [/GOOGLE/, 'Google'], [/TELEGRAM/, 'Telegram'], [/VAPID/, 'Web Push'], [/^AWS_/, 'S3/AWS']];
const RENEW = { Brevo: 'https://app.brevo.com/settings/keys/api' };
const servizio = (k) => (SERVIZI.find(([re]) => re.test(k)) || [, null])[1];

let project = null, n = 0, never = 0, dated = 0, unknown = 0;
for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
  const h = line.match(/^## (.+)$/);
  if (h) { project = h[1].trim(); continue; }
  const m = line.match(/^\| `([A-Z0-9_]+)` \|(.*)\|\s*(\d{4}-\d{2}-\d{2}|mai|\?)\s*\|$/);
  if (!m || !project || project.startsWith('Domini')) continue;
  const [, key, mid, val] = m;
  if (val === '?') { unknown++; continue; } // senza data: resta un'azione nel cruscotto
  const cells = mid.split('|').map((c) => c.trim());
  const modified = cells[cells.length - 1]; // "Ultima modifica"
  const svc = servizio(key);
  await sql.query(
    `INSERT INTO expirations (source, ref, project_id, project_name, kind, service, env_var, expires_on, never, renew_url, env_updated_at)
     VALUES ('manual', $1, $2, $3, 'chiave', $4, $5, $6::date, $7, $8, $9::timestamptz)
     ON CONFLICT (source, ref) DO UPDATE SET expires_on = $6::date, never = $7, service = $4, renew_url = $8, env_updated_at = $9::timestamptz, updated_at = now()`,
    [`${project}:${key}`, ids[project] ?? null, project, svc, key, val === 'mai' ? null : val, val === 'mai', svc ? RENEW[svc] ?? null : null, /^\d{4}-/.test(modified) ? modified + 'T23:59:59Z' : null],
  );
  n++;
  if (val === 'mai') never++; else dated++;
}
console.log(`Importate ${n} scadenze (${never} "mai", ${dated} con data); ${unknown} senza data lasciate come azioni.`);
