// Riconosce il servizio dal nome della variabile d'ambiente (solo nomi, mai valori).
const SERVIZI: [RegExp, string][] = [
  [/BREVO|SENDINBLUE/, "Brevo"], [/STRIPE/, "Stripe"], [/RESEND/, "Resend"],
  [/OPENAI/, "OpenAI"], [/ANTHROPIC|CLAUDE/, "Anthropic"], [/GEMINI/, "Google AI"],
  [/SUPABASE/, "Supabase"], [/DATABASE_URL|POSTGRES|NEON|^PG[A-Z_]*$/, "Database"],
  [/UPSTASH|REDIS|^KV_/, "Redis/KV"], [/BLOB/, "Vercel Blob"], [/CLERK/, "Clerk"],
  [/AUTH/, "Auth"], [/GOOGLE/, "Google"], [/TELEGRAM/, "Telegram"], [/GITHUB/, "GitHub"],
  [/SENTRY/, "Sentry"], [/MAILCHIMP/, "Mailchimp"], [/TWILIO/, "Twilio"],
  [/CLOUDINARY/, "Cloudinary"], [/VAPID/, "Web Push"], [/^AWS_/, "S3/AWS"],
];

export function servizio(key: string): string {
  return SERVIZI.find(([re]) => re.test(key))?.[1] ?? "?";
}

/** Variabili che non hanno una scadenza propria: pubbliche, di configurazione o gestite da un'integrazione. */
const NON_SCADE: RegExp[] = [
  /^NEXT_PUBLIC_/, /^VITE_/, /^PG[A-Z_]*$/, /^POSTGRES_/, /^DATABASE_URL/, /^NEON_/,
  /^KV_/, /^REDIS_URL$/, /^BLOB_/, /^AWS_REGION$/, /^AWS_ENDPOINT/, /_URL$/, /_EMAIL$/,
  /_EMAILS$/, /^MAIL_/, /^VAPID_/, /_SUBJECT$/, /_USERNAME$/, /_CHAT_ID$/,
];
export function nonScadeDiSuo(key: string): boolean {
  return NON_SCADE.some((re) => re.test(key));
}
