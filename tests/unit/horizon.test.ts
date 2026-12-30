import { expect, test } from 'vitest';
import { angleDiff, balconyHorizon, binOf, BINS, fillGaps, isVisible, openHorizon, paint } from '../../src/core/horizon';

test('ángulos: el camino corto cruza el norte', () => {
  expect(angleDiff(10, 350)).toBe(20);
  expect(angleDiff(350, 10)).toBe(-20);
  expect(binOf(359.5)).toBe(0);
  expect(binOf(-2)).toBe(179);
});

test('visibilidad entre suelo y techo', () => {
  const h = openHorizon();
  h.floor[90] = 20; h.ceil[90] = 50;
  expect([10, 35, 60].map((a) => isVisible(h, 180, a))).toEqual([false, true, false]);
  expect(isVisible(h, 0, -1)).toBe(false);
  expect(isVisible(h, 0, 90)).toBe(true);
});

test('pintar cruzando el norte no deja huecos ni ensucia el otro lado', () => {
  const v: (number | null)[] = new Array(BINS).fill(null);
  paint(v, { az: 350, alt: 10 }, { az: 10, alt: 30 });
  for (const az of [350, 352, 356, 0, 4, 10]) expect(v[binOf(az)]).not.toBeNull();
  expect(v[0]).toBeCloseTo(20);
  expect(v[90]).toBeNull();
  expect(v.filter((x) => x !== null).length).toBe(11);
});

test('pintar limita la altura a 0..90', () => {
  const v: (number | null)[] = new Array(BINS).fill(null);
  paint(v, { az: 100, alt: -20 }, { az: 100, alt: -20 });
  expect(v[50]).toBe(0);
});

test('rellenar huecos interpola en círculo', () => {
  const v: (number | null)[] = new Array(BINS).fill(null);
  v[170] = 10; v[10] = 30;
  const f = fillGaps(v, 0);
  expect(f[0]).toBeCloseTo(20);
  expect(f[90]).toBeCloseTo(20);
  expect(fillGaps(new Array(BINS).fill(null), 7)).toEqual(new Array(BINS).fill(7));
  const one = new Array(BINS).fill(null); one[3] = 12;
  for (const x of fillGaps(one, 0)) expect(x).toBeCloseTo(12);
});

test('balcón: el muro tapa detrás y el techo tapa arriba', () => {
  const h = balconyHorizon({ facing: 180, front: 20, roof: 60 });
  expect(isVisible(h, 180, 40)).toBe(true);
  expect(isVisible(h, 180, 15)).toBe(false);
  expect(isVisible(h, 180, 65)).toBe(false);
  expect(isVisible(h, 0, 40)).toBe(false);
});
