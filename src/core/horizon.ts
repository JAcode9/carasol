import { mod360 } from './sun';

/** Cada casilla cubre 2° de azimut; la casilla i está centrada en i * BIN. */
export const BINS = 180;
export const BIN = 360 / BINS;

/**
 * Lo que tapa el cielo visto desde un punto. El sol se ve si floor < altura < ceil.
 * floor: edificios, árboles, muros. ceil: toldo, voladizo o balcón de arriba (90 = nada).
 */
export interface Horizon {
  floor: number[];
  ceil: number[];
}
export type Layer = keyof Horizon;

export const openHorizon = (): Horizon => ({
  floor: new Array(BINS).fill(0),
  ceil: new Array(BINS).fill(90),
});

export const cloneHorizon = (h: Horizon): Horizon => ({ floor: [...h.floor], ceil: [...h.ceil] });

export const binOf = (az: number) => Math.round(mod360(az) / BIN) % BINS;

/** Diferencia angular con signo, por el camino corto, en [-180, 180). */
export const angleDiff = (to: number, from: number) => mod360(to - from + 180) - 180;

const clampAlt = (a: number) => Math.max(0, Math.min(90, a));

export function isVisible(h: Horizon, az: number, alt: number): boolean {
  if (alt <= 0) return false;
  const b = binOf(az);
  // Un techo a 90° significa "sin techo": el cénit también se ve.
  return alt > h.floor[b] && (h.ceil[b] >= 90 || alt < h.ceil[b]);
}

export interface Point { az: number; alt: number }

/** Pinta en `values` el tramo entre dos puntos. Devuelve las casillas tocadas. */
export function paint(values: (number | null)[], a: Point, b: Point): number[] {
  const span = angleDiff(b.az, a.az);
  const steps = Math.max(1, Math.ceil(Math.abs(span) / (BIN / 2)));
  const touched = new Set<number>();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bin = binOf(a.az + span * t);
    values[bin] = clampAlt(a.alt + (b.alt - a.alt) * t);
    touched.add(bin);
  }
  return [...touched];
}

/** Rellena los huecos (null) interpolando entre los vecinos, dando la vuelta al círculo. */
export function fillGaps(values: (number | null)[], fallback: number): number[] {
  const known = values.flatMap((v, i) => (v === null ? [] : [i]));
  if (known.length === 0) return values.map(() => fallback);
  const out = values.map((v) => v ?? 0);
  known.forEach((from, k) => {
    const to = known[(k + 1) % known.length];
    const gap = (to - from + values.length) % values.length || values.length;
    for (let s = 1; s < gap; s++) {
      const t = s / gap;
      out[(from + s) % values.length] = values[from]! * (1 - t) + values[to]! * t;
    }
  });
  return out;
}

export interface BalconyTemplate {
  /** Hacia dónde mira, en grados. */
  facing: number;
  /** Altura angular del edificio de enfrente. */
  front: number;
  /** Altura angular a la que empieza el techo mirando de frente (90 = sin techo). */
  roof: number;
}

/** Balcón o ventana en una fachada plana: el muro tapa media esfera por detrás. */
export function balconyHorizon({ facing, front, roof }: BalconyTemplate): Horizon {
  const h = openHorizon();
  for (let i = 0; i < BINS; i++) {
    const off = Math.abs(angleDiff(i * BIN, facing));
    if (off >= 90) {
      h.floor[i] = 90;
      continue;
    }
    // Una línea horizontal paralela a la fachada baja al alejarse del frente.
    const c = Math.cos((off * Math.PI) / 180);
    const slope = (deg: number) => (Math.atan(Math.tan((deg * Math.PI) / 180) * c) * 180) / Math.PI;
    h.floor[i] = slope(front);
    h.ceil[i] = roof >= 90 ? 90 : slope(roof);
  }
  return h;
}
