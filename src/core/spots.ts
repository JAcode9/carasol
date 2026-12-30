import { BINS, openHorizon, type Horizon } from './horizon';
import type { Place } from './analysis';
import { isValidZone } from './time';

export interface Spot extends Place { id: string; name: string; created: number }

const KEY = 'carasol.spots.v1';
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

const isProfile = (x: unknown): x is number[] =>
  Array.isArray(x) && x.length === BINS && x.every((v) => typeof v === 'number' && v >= 0 && v <= 90);
const inRange = (x: unknown, max: number): x is number =>
  typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= max;

/** Valida datos externos (copias, enlaces, almacenamiento). Devuelve null si no son fiables. */
export function parseSpot(x: any): Spot | null {
  if (!x || typeof x !== 'object') return null;
  if (typeof x.name !== 'string' || !x.name.trim()) return null;
  if (!inRange(x.lat, 90) || !inRange(x.lon, 180)) return null;
  if (typeof x.tz !== 'string' || !isValidZone(x.tz)) return null;
  if (!isProfile(x.horizon?.floor) || !isProfile(x.horizon?.ceil)) return null;
  return {
    id: typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) ? x.id : newId(),
    name: x.name.trim().slice(0, 60),
    created: typeof x.created === 'number' ? x.created : 0,
    lat: x.lat, lon: x.lon, tz: x.tz,
    horizon: { floor: x.horizon.floor, ceil: x.horizon.ceil },
  };
}

export function loadSpots(store: Pick<Storage, 'getItem'>): Spot[] {
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.flatMap((x) => parseSpot(x) ?? []) : [];
  } catch { return []; }
}

export const saveSpots = (store: Pick<Storage, 'setItem'>, spots: Spot[]) => store.setItem(KEY, JSON.stringify(spots));

/* --- Copia de seguridad --- */
export const exportBackup = (spots: Spot[]) => JSON.stringify({ app: 'carasol', version: 1, spots });
export function parseBackup(text: string): Spot[] {
  try {
    const x = JSON.parse(text);
    return x?.app === 'carasol' && Array.isArray(x.spots) ? x.spots.flatMap((s: unknown) => parseSpot(s) ?? []) : [];
  } catch { return []; }
}

/** Añade los importados; si un id ya existe, gana la versión importada. */
export function mergeSpots(current: Spot[], incoming: Spot[]): Spot[] {
  const byId = new Map(current.map((s) => [s.id, s]));
  for (const s of incoming) byId.set(s.id, s);
  return [...byId.values()];
}

/* --- Enlaces para compartir --- */
const b64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Redondea la posición a ~1 km: basta para el sol y no revela la dirección exacta. */
export function encodeShare(s: Spot): string {
  const bytes = Uint8Array.from([...s.horizon.floor, ...s.horizon.ceil], (v) => Math.round(v * 2));
  const meta = new TextEncoder().encode(JSON.stringify([s.name, +s.lat.toFixed(2), +s.lon.toFixed(2), s.tz]));
  return `${b64(meta)}.${b64(bytes)}`;
}

export function decodeShare(text: string): Spot | null {
  try {
    const code = text.trim().split('#s=').pop()!;
    const [meta, prof] = code.split('.');
    const [name, lat, lon, tz] = JSON.parse(new TextDecoder().decode(unb64(meta)));
    const v = Array.from(unb64(prof), (b) => b / 2);
    if (v.length !== BINS * 2) return null;
    const horizon: Horizon = { floor: v.slice(0, BINS), ceil: v.slice(BINS) };
    return parseSpot({ id: newId(), name, lat, lon, tz, horizon, created: Date.now() });
  } catch { return null; }
}

/** Terraza inventada en Cádiz, con edificios bajos y una torre al oeste. */
export function demoSpot(): Spot {
  const horizon = openHorizon();
  for (let i = 0; i < BINS; i++) {
    const az = i * 2;
    const block = (a: number, b: number, h: number) => { if (az >= a && az < b) horizon.floor[i] = Math.max(horizon.floor[i], h); };
    horizon.floor[i] = 4 + 2 * Math.sin(az / 17);
    block(40, 88, 18); block(88, 112, 31); block(112, 128, 24); block(150, 176, 16);
    block(176, 200, 22); block(232, 250, 48); block(250, 290, 21); block(300, 360, 70); block(0, 40, 70);
  }
  return { id: newId(), name: 'Terraza de ejemplo', lat: 36.53, lon: -6.29, tz: 'Europe/Madrid', horizon, created: Date.now() };
}
