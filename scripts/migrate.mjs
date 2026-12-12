import { neon } from '@neondatabase/serverless';
import { SCHEMA } from '../src/lib/schema.ts';
const url = process.env.DATABASE_URL;
if (!url) { console.error('Manca DATABASE_URL'); process.exit(1); }
const sql = neon(url);
for (const stmt of SCHEMA) await sql.query(stmt);
console.log(`Schema applicato (${SCHEMA.length} istruzioni).`);
