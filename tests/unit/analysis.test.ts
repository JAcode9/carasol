import { expect, test } from 'vitest';
import { daylight, growingSeasonHours, plantAdvice, statusAt, SHADE, SLOTS, sunIntervals, totalMinutes, yearMap, type Place } from '../../src/core/analysis';
import { balconyHorizon, openHorizon } from '../../src/core/horizon';
import { dayStart, fmtDuration, fmtTime, wallClock, zoneOffset } from '../../src/core/time';

const cadiz = (horizon = openHorizon()): Place => ({ lat: 36.53, lon: -6.29, tz: 'Europe/Madrid', horizon });

test('horizonte abierto: el sol directo dura lo mismo que el día', () => {
  for (const day of ['2026-03-20', '2026-06-21', '2026-12-21']) {
    const d = daylight(cadiz(), day)!;
    expect(sunIntervals(cadiz(), day)).toEqual([d]);
  }
  // Duración conocida a 36,5° N: unas 14 h 35 min en junio y 9 h 40 min en diciembre.
  expect(totalMinutes(sunIntervals(cadiz(), '2026-06-21')) / 60).toBeCloseTo(14.6, 0);
  expect(totalMinutes(sunIntervals(cadiz(), '2026-12-21')) / 60).toBeCloseTo(9.7, 0);
});

test('balcón al norte: nada en invierno, algo en verano', () => {
  const p = cadiz(balconyHorizon({ facing: 0, front: 0, roof: 90 }));
  expect(sunIntervals(p, '2026-12-21')).toEqual([]);
  expect(sunIntervals(p, '2026-06-21').length).toBe(2); // Primera y última hora.
});

test('balcón al este: sol solo por la mañana', () => {
  const [x, ...rest] = sunIntervals(cadiz(balconyHorizon({ facing: 90, front: 0, roof: 90 })), '2026-03-20');
  expect(rest).toEqual([]);
  expect(x.to).toBeGreaterThan(13 * 60); // El mediodía solar en Cádiz ronda las 13:32 CET.
  expect(x.to).toBeLessThan(14 * 60);
});

test('estado: ahora, luego, otro día y nunca', () => {
  const p = cadiz(balconyHorizon({ facing: 90, front: 0, roof: 90 }));
  expect(statusAt(p, '2026-03-20', 600).kind).toBe('sun');
  expect(statusAt(p, '2026-03-20', 60)).toMatchObject({ kind: 'shade', next: { inDays: 0 } });
  expect(statusAt(p, '2026-03-20', 1200)).toMatchObject({ kind: 'shade', next: { inDays: 1, day: '2026-03-21' } });
  const walled = openHorizon(); walled.floor.fill(90);
  expect(statusAt(cadiz(walled), '2026-03-20', 600)).toEqual({ kind: 'shade', next: null });
  const north = statusAt(cadiz(balconyHorizon({ facing: 0, front: 0, roof: 90 })), '2026-12-21', 600);
  expect(north.kind === 'shade' && north.next!.inDays).toBeGreaterThan(80); // Vuelve hacia el equinoccio.
});

test('mapa anual coherente con el cálculo minuto a minuto', () => {
  const p = cadiz(balconyHorizon({ facing: 200, front: 25, roof: 65 }));
  const y = yearMap(p, 2026);
  expect(y.days).toBe(365);
  expect(yearMap(p, 2028).days).toBe(366);
  for (const [i, day] of [[0, '2026-01-01'], [171, '2026-06-21'], [300, '2026-10-28']] as const) {
    expect(Math.abs(y.daily[i] - totalMinutes(sunIntervals(p, day)))).toBeLessThanOrEqual(20);
  }
  expect(y.cells[171 * SLOTS + 60]).toBe(SHADE); // 10:00 de junio: aún tras el muro.
});

test('latitudes extremas y hemisferio sur', () => {
  const svalbard: Place = { lat: 78.2, lon: 15.6, tz: 'Arctic/Longyearbyen', horizon: openHorizon() };
  expect(daylight(svalbard, '2026-12-21')).toBeNull();
  expect(totalMinutes(sunIntervals(svalbard, '2026-06-21'))).toBe(1440);
  const m = yearMap({ lat: -34.6, lon: -58.4, tz: 'America/Argentina/Buenos_Aires', horizon: openHorizon() }, 2026).monthly;
  expect(m[0]).toBeGreaterThan(m[6]);
  expect(growingSeasonHours(m, -34.6)).toBeGreaterThan(growingSeasonHours(m, 34.6));
});

test('zonas horarias y cambio de hora', () => {
  expect(zoneOffset(Date.parse('2026-01-15T12:00Z'), 'Europe/Madrid')).toBe(60);
  expect(zoneOffset(Date.parse('2026-07-15T12:00Z'), 'Europe/Madrid')).toBe(120);
  expect(dayStart('2026-07-01', 'Asia/Kolkata')).toBe(Date.parse('2026-06-30T18:30Z'));
  expect(dayStart('2026-07-01', 'Pacific/Auckland')).toBe(Date.parse('2026-06-30T12:00Z'));
  expect(wallClock(Date.parse('2026-06-30T23:30Z'), 'Europe/Madrid')).toEqual({ day: '2026-07-01', minute: 90 });
  // Una hora de salto al pasar a horario de verano.
  const before = daylight(cadiz(), '2026-03-28')!.from, after = daylight(cadiz(), '2026-03-29')!.from;
  expect(after - before).toBeGreaterThan(55);
});

test('formatos y consejos', () => {
  expect([fmtTime(65.2), fmtTime(1440), fmtDuration(45), fmtDuration(120), fmtDuration(119.7)]).toEqual(['01:05', '24:00', '45 min', '2 h', '2 h']);
  expect([6, 5.9, 3, 2.9].map((h) => plantAdvice(h).level)).toEqual(['full', 'partial', 'partial', 'shade']);
});
