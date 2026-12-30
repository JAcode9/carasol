/** Posición aparente del sol. Ecuaciones de la NOAA (Meeus, "Astronomical Algorithms"). */
const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
export const mod360 = (d: number) => ((d % 360) + 360) % 360;

export interface SunPos {
  /** Azimut en grados desde el norte geográfico, en sentido horario. */
  az: number;
  /** Altura sobre el horizonte en grados, con refracción atmosférica. */
  alt: number;
}

export function sunPosition(ms: number, lat: number, lon: number): SunPos {
  const jd = ms / 86400000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const L0 = mod360(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C =
    sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    sin(2 * M) * (0.019993 - 0.000101 * T) +
    sin(3 * M) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * sin(omega);
  const eps =
    23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * cos(omega);
  const decl = Math.asin(sin(eps) * sin(lambda)) / RAD;
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const eqTime =
    (4 / RAD) *
    (y * sin(2 * L0) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L0) -
      0.5 * y * y * sin(4 * L0) - 1.25 * e * e * sin(2 * M));
  const utcMin = (((ms / 60000) % 1440) + 1440) % 1440;
  const H = mod360(utcMin / 4 + eqTime / 4 + lon) - 180;

  const sinAlt = sin(lat) * sin(decl) + cos(lat) * cos(decl) * cos(H);
  const trueAlt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
  const az = mod360(
    Math.atan2(sin(H), cos(H) * sin(lat) - Math.tan(decl * RAD) * cos(lat)) / RAD + 180,
  );
  return { az, alt: trueAlt + refraction(trueAlt) };
}

/** Refracción (Bennett/Saemundsson). Por debajo de -1° el sol no se ve y no se corrige. */
function refraction(alt: number): number {
  if (alt < -1) return 0;
  return 1.02 / 60 / Math.tan((alt + 10.3 / (alt + 5.11)) * RAD);
}
