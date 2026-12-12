import { neon } from "@neondatabase/serverless";
import { SCHEMA } from "./schema";

let client: ReturnType<typeof neon> | null = null;

/** Esegue una query parametrica e restituisce le righe. */
export async function q<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL mancante");
    client = neon(url);
  }
  return (await client.query(text, params)) as T[];
}

let ready: Promise<void> | null = null;
/** Crea le tabelle se mancano (una volta per istanza). */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const stmt of SCHEMA) await q(stmt);
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}
