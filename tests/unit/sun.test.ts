import { expect, test } from 'vitest';
import ref from '../fixtures/sun.json';
import { angleDiff } from '../../src/core/horizon';
import { sunPosition } from '../../src/core/sun';

test('coincide con pvlib (NREL SPA) en 280 instantes de 7 lugares', () => {
  expect(ref.length).toBe(280);
  for (const r of ref) {
    const s = sunPosition(Date.parse(r.t), r.lat, r.lon);
    // Cerca del cénit el azimut degenera: se compara la separación real en el cielo.
    const daz = angleDiff(s.az, r.az) * Math.cos((r.alt * Math.PI) / 180);
    expect(Math.abs(daz), JSON.stringify(r)).toBeLessThan(0.03);
    // pvlib aplica la refracción con otro corte justo bajo el horizonte.
    if (r.alt < -1.2 || r.alt > 0) expect(Math.abs(s.alt - r.alt), JSON.stringify(r)).toBeLessThan(0.05);
  }
});

test('ejemplo publicado por el NREL (Golden, Colorado, 2003)', () => {
  const s = sunPosition(Date.parse('2003-10-17T12:30:30-07:00'), 39.742476, -105.1786);
  expect(s.az).toBeCloseTo(194.34, 1);
  expect(90 - s.alt).toBeCloseTo(50.11, 1);
});
