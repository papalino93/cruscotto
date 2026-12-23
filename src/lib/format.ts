const TZ = "Europe/Rome";

export function ago(d: Date | string | number | null | undefined): string {
  if (!d) return "—";
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "adesso";
  if (s < 3600) return `${Math.floor(s / 60)} min fa`;
  if (s < 86400) return `${Math.floor(s / 3600)} h fa`;
  const days = Math.floor(s / 86400);
  if (days < 60) return days === 1 ? "1 giorno fa" : `${days} giorni fa`;
  return `${Math.floor(days / 30)} mesi fa`;
}

export function fmtDate(d: Date | string | number | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("it-IT", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(d: Date | string | number | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("it-IT", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function fmtMs(ms: number | null | undefined): string {
  if (ms == null) return "—";
  return ms >= 60_000 ? `${Math.round(ms / 6000) / 10} min` : ms >= 1000 ? `${Math.round(ms / 100) / 10} s` : `${ms} ms`;
}
