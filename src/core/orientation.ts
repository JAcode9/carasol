import { mod360 } from './sun';
import type { Point } from './horizon';

/** Matriz dispositivo → tierra (x este, y norte, z arriba), por filas. */
export type Mat3 = readonly number[];
const RAD = Math.PI / 180;

/** R = Rz(alpha)·Rx(beta)·Ry(gamma), como define la especificación DeviceOrientation del W3C. */
export function rotation(alpha: number, beta: number, gamma: number): Mat3 {
  const [cA, sA] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)];
  const [cB, sB] = [Math.cos(beta * RAD), Math.sin(beta * RAD)];
  const [cG, sG] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  return [
    cA * cG - sA * sB * sG, -sA * cB, cA * sG + sA * sB * cG,
    sA * cG + cA * sB * sG, cA * cB, sA * sG - cA * sB * cG,
    -cB * sG, sB, cB * cG,
  ];
}

/** Hacia dónde apunta la cámara trasera (eje -z del móvil). El azimut aún no está calibrado. */
export function cameraDirection(m: Mat3): Point {
  return {
    az: mod360(Math.atan2(-m[2], -m[5]) / RAD),
    alt: Math.asin(Math.max(-1, Math.min(1, -m[8]))) / RAD,
  };
}

/** Rumbo del borde superior del móvil. Solo tiene sentido con el móvil casi plano. */
export const topHeading = (m: Mat3) => mod360(Math.atan2(m[1], m[4]) / RAD);
export const isFlat = (m: Mat3) => m[8] > Math.cos(25 * RAD);

/**
 * Proyecta una dirección del cielo en la pantalla, en unidades de distancia focal desde el
 * centro (x derecha, y abajo). `offset` es la calibración: rumbo real = medido + offset.
 */
export function project(m: Mat3, p: Point, offset: number, screenAngle = 0): { x: number; y: number } | null {
  const az = (p.az - offset) * RAD, alt = p.alt * RAD;
  const v = [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)];
  const dev = [0, 1, 2].map((c) => m[c] * v[0] + m[3 + c] * v[1] + m[6 + c] * v[2]);
  if (dev[2] > -0.1) return null; // Detrás de la cámara o casi de perfil.
  const x = dev[0] / -dev[2], y = -dev[1] / -dev[2];
  const [c, s] = [Math.cos(screenAngle * RAD), Math.sin(screenAngle * RAD)];
  return { x: x * c + y * s, y: -x * s + y * c };
}

/** Media de ángulos, que no se rompe al cruzar el norte. */
export function meanAngle(xs: number[]): number {
  return mod360(Math.atan2(
    xs.reduce((a, x) => a + Math.sin(x * RAD), 0),
    xs.reduce((a, x) => a + Math.cos(x * RAD), 0),
  ) / RAD);
}

/** Margen de altura entre la mira y el sol para aceptar que de verdad se apunta a él. */
export const SUN_AIM_TOLERANCE = 12;
export function sunCalibration(raw: Point, sun: Point): { offset: number } | { error: 'low' | 'high' | 'miss' } {
  if (sun.alt < 3) return { error: 'low' };
  if (sun.alt > 75) return { error: 'high' };
  if (Math.abs(raw.alt - sun.alt) > SUN_AIM_TOLERANCE) return { error: 'miss' };
  return { offset: mod360(sun.az - raw.az) };
}
