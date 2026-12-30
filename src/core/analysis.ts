import { isVisible, type Horizon } from './horizon';
import { sunPosition } from './sun';
import { addDays, dayStart, type Day } from './time';

export interface Place { lat: number; lon: number; tz: string; horizon: Horizon }
export interface Interval { from: number; to: number }

/** Tramos de sol directo de un día, en minutos de reloj, con precisión de un minuto. */
export function sunIntervals(p: Place, day: Day, step = 1): Interval[] {
  const start = dayStart(day, p.tz);
  const out: Interval[] = [];
  let open: number | null = null;
  for (let m = 0; m < 1440; m += step) {
    const s = sunPosition(start + m * 60000, p.lat, p.lon);
    const lit = isVisible(p.horizon, s.az, s.alt);
    if (lit && open === null) open = m;
    if (!lit && open !== null) { out.push({ from: open, to: m }); open = null; }
  }
  if (open !== null) out.push({ from: open, to: 1440 });
  return out;
}

/** Salida y puesta teóricas con horizonte despejado; null si no hay noche o no hay día. */
export function daylight(p: Place, day: Day): Interval | null {
  const start = dayStart(day, p.tz);
  const up = (m: number) => sunPosition(start + m * 60000, p.lat, p.lon).alt > 0;
  let from = -1, to = -1;
  for (let m = 0; m < 1440; m++) if (up(m)) { if (from < 0) from = m; to = m + 1; }
  return from < 0 ? null : { from, to };
}

export const totalMinutes = (xs: Interval[]) => xs.reduce((a, x) => a + x.to - x.from, 0);

export const NIGHT = 0, SHADE = 1, SUN = 2;
export const YEAR_STEP = 10;
export const SLOTS = 1440 / YEAR_STEP;

export interface YearMap {
  year: number;
  days: number;
  /** cells[día * SLOTS + franja] = NIGHT | SHADE | SUN */
  cells: Uint8Array;
  /** Minutos de sol directo de cada día. */
  daily: number[];
  /** Media diaria, en horas, de cada mes. */
  monthly: number[];
}

export function yearMap(p: Place, year: number): YearMap {
  const first = `${year}-01-01`;
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const cells = new Uint8Array(days * SLOTS);
  const daily: number[] = [];
  const sum = new Array(12).fill(0), count = new Array(12).fill(0);
  for (let d = 0; d < days; d++) {
    const day = addDays(first, d);
    const start = dayStart(day, p.tz);
    let lit = 0;
    for (let s = 0; s < SLOTS; s++) {
      const pos = sunPosition(start + (s + 0.5) * YEAR_STEP * 60000, p.lat, p.lon);
      if (pos.alt <= 0) continue;
      const sun = isVisible(p.horizon, pos.az, pos.alt);
      cells[d * SLOTS + s] = sun ? SUN : SHADE;
      if (sun) lit += YEAR_STEP;
    }
    daily.push(lit);
    const month = Number(day.slice(5, 7)) - 1;
    sum[month] += lit;
    count[month]++;
  }
  return { year, days, cells, daily, monthly: sum.map((x, i) => x / count[i] / 60) };
}

export type Status =
  | { kind: 'sun'; until: number }
  | { kind: 'shade'; next: { day: Day; minute: number; inDays: number } | null };

/** Qué pasa ahora y cuándo cambia. Busca el próximo sol hasta un año vista. */
export function statusAt(p: Place, day: Day, minute: number): Status {
  const today = sunIntervals(p, day);
  const now = today.find((x) => minute >= x.from && minute < x.to);
  if (now) return { kind: 'sun', until: now.to };
  const later = today.find((x) => x.from > minute);
  if (later) return { kind: 'shade', next: { day, minute: later.from, inDays: 0 } };
  for (let i = 1; i <= 366; i++) {
    const d = addDays(day, i);
    // Paso grueso para descartar días enteros sin sol; luego se afina el que sí tiene.
    if (sunIntervals(p, d, i < 3 ? 1 : 5).length) {
      return { kind: 'shade', next: { day: d, minute: sunIntervals(p, d)[0].from, inDays: i } };
    }
  }
  return { kind: 'shade', next: null };
}

export interface PlantAdvice { level: 'full' | 'partial' | 'shade'; title: string; range: string; plants: string[] }

/** Clasificación hortícola habitual por horas de sol directo en temporada de crecimiento. */
export function plantAdvice(hours: number): PlantAdvice {
  if (hours >= 6) return {
    level: 'full', title: 'Pleno sol', range: '6 h o más al día',
    plants: ['Tomate', 'Pimiento', 'Lavanda', 'Romero', 'Buganvilla', 'Geranio'],
  };
  if (hours >= 3) return {
    level: 'partial', title: 'Semisombra', range: 'de 3 a 6 h al día',
    plants: ['Lechuga', 'Perejil', 'Menta', 'Fresa', 'Hortensia', 'Fucsia'],
  };
  return {
    level: 'shade', title: 'Sombra', range: 'menos de 3 h al día',
    plants: ['Helecho', 'Hosta', 'Aspidistra', 'Hiedra', 'Begonia', 'Cinta'],
  };
}

/** Media de los seis meses cálidos del hemisferio. */
export function growingSeasonHours(monthly: number[], lat: number): number {
  const months = lat >= 0 ? [3, 4, 5, 6, 7, 8] : [9, 10, 11, 0, 1, 2];
  return months.reduce((a, m) => a + monthly[m], 0) / 6;
}
