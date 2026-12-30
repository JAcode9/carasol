import { expect, test } from 'vitest';
import { angleDiff } from '../../src/core/horizon';
import { cameraDirection, isFlat, meanAngle, project, rotation, sunCalibration, topHeading } from '../../src/core/orientation';

test('móvil vertical: la cámara mira al horizonte y alpha gira al revés que la brújula', () => {
  for (const [alpha, az] of [[0, 0], [90, 270], [180, 180], [270, 90]]) {
    const d = cameraDirection(rotation(alpha, 90, 0));
    expect(Math.abs(angleDiff(d.az, az))).toBeLessThan(1e-6);
    expect(d.alt).toBeCloseTo(0);
  }
});

test('inclinar hacia el cielo sube la mira', () => {
  expect(cameraDirection(rotation(0, 120, 0)).alt).toBeCloseTo(30);
  expect(cameraDirection(rotation(0, 60, 0)).alt).toBeCloseTo(-30);
});

test('móvil plano: rumbo del borde superior', () => {
  const m = rotation(90, 5, 0);
  expect(isFlat(m)).toBe(true);
  expect(isFlat(rotation(0, 90, 0))).toBe(false);
  expect(topHeading(m)).toBeCloseTo(270);
});

test('la proyección centra lo que apunta la mira, con cualquier giro', () => {
  for (const [a, b, g] of [[0, 90, 0], [33, 110, 12], [250, 75, -20]]) {
    const m = rotation(a, b, g), d = cameraDirection(m), off = 47;
    const p = project(m, { az: d.az + off, alt: d.alt }, off)!;
    expect(Math.hypot(p.x, p.y)).toBeLessThan(1e-9);
    expect(project(m, { az: d.az + off + 180, alt: -d.alt }, off)).toBeNull();
  }
});

test('la proyección respeta derecha y arriba', () => {
  const m = rotation(0, 90, 0);
  const right = project(m, { az: 10, alt: 0 }, 0)!, up = project(m, { az: 0, alt: 10 }, 0)!;
  expect(right.x).toBeCloseTo(Math.tan(Math.PI / 18));
  expect(up.y).toBeCloseTo(-Math.tan(Math.PI / 18));
  // Apaisado (90°): lo que en el móvil queda "arriba" pasa a la izquierda o derecha de la pantalla.
  const land = project(rotation(0, 0, -90), { az: 0, alt: 0 }, 0);
  expect(land === null || Number.isFinite(land.x)).toBe(true);
});

test('media de ángulos alrededor del norte', () => {
  expect(Math.abs(angleDiff(meanAngle([350, 10, 0]), 0))).toBeLessThan(1e-6);
});

test('calibrar con el sol corrige la brújula y rechaza apuntados dudosos', () => {
  expect(sunCalibration({ az: 350, alt: 31 }, { az: 20, alt: 30 })).toEqual({ offset: 30 });
  expect(sunCalibration({ az: 0, alt: 60 }, { az: 20, alt: 30 })).toEqual({ error: 'miss' });
  expect(sunCalibration({ az: 0, alt: 1 }, { az: 20, alt: 1 })).toEqual({ error: 'low' });
  expect(sunCalibration({ az: 0, alt: 80 }, { az: 20, alt: 80 })).toEqual({ error: 'high' });
});
