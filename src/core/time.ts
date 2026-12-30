/** Fechas de calendario "AAAA-MM-DD" y minutos de reloj en la zona horaria de cada lugar. */
export type Day = string;
const formatters = new Map<string, Intl.DateTimeFormat>();

function parts(ms: number, tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(tz, f);
  }
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(ms)) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return p;
}

export function isValidZone(tz: string): boolean {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}

export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** Desfase respecto a UTC, en minutos (positivo al este). */
export function zoneOffset(ms: number, tz: string): number {
  const p = parts(ms, tz);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((wall - Math.floor(ms / 1000) * 1000) / 60000);
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayFromUtc = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);
export const utcOf = (day: Day) => Date.parse(day + 'T00:00:00Z');
export const addDays = (day: Day, n: number): Day => dayFromUtc(utcOf(day) + n * 86400000);

export function wallClock(ms: number, tz: string): { day: Day; minute: number } {
  const p = parts(ms, tz);
  return { day: `${p.year}-${pad(p.month)}-${pad(p.day)}`, minute: p.hour * 60 + p.minute + p.second / 60 };
}

/**
 * Instante UTC del minuto 0 de un día. Usa el desfase del mediodía, así que en los dos días
 * del cambio de hora solo se desvían las horas de madrugada, cuando no hay sol.
 */
export function dayStart(day: Day, tz: string): number {
  const utc = utcOf(day);
  let offset = zoneOffset(utc + 12 * 3600000, tz);
  offset = zoneOffset(utc + 12 * 3600000 - offset * 60000, tz);
  return utc - offset * 60000;
}

export const fmtTime = (minute: number) => {
  const m = Math.min(1440, Math.max(0, Math.round(minute)));
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export const fmtDuration = (minutes: number) => {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  if (h === 0) return `${m} min`;
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
};
