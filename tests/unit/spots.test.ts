import { expect, test } from 'vitest';
import { decodeShare, demoSpot, encodeShare, exportBackup, loadSpots, mergeSpots, parseBackup, parseSpot, saveSpots } from '../../src/core/spots';

const memory = (init?: string) => {
  let v = init ?? null;
  return { getItem: () => v, setItem: (_: string, x: string) => { v = x; } };
};

test('guardar y cargar; datos corruptos no rompen la app', () => {
  const s = memory(), d = demoSpot();
  saveSpots(s, [d]);
  expect(loadSpots(s)).toEqual([d]);
  for (const bad of ['{', 'null', '{}', '[1,null,{"name":"x"}]']) expect(loadSpots(memory(bad))).toEqual([]);
});

test('enlace: conserva nombre y perfil, y redondea la ubicación', () => {
  const d = { ...demoSpot(), name: 'Balcón ñ ☀️ de Ana', lat: 36.534567, lon: -6.291234 };
  const r = decodeShare('https://x.test/carasol/#s=' + encodeShare(d))!;
  expect(r.name).toBe(d.name);
  expect([r.lat, r.lon]).toEqual([36.53, -6.29]);
  r.horizon.floor.forEach((v, i) => expect(Math.abs(v - d.horizon.floor[i])).toBeLessThanOrEqual(0.25));
  expect(r.id).not.toBe(d.id);
  for (const bad of ['', 'hola', 'a.b', encodeShare(d).slice(0, -9)]) expect(decodeShare(bad)).toBeNull();
});

test('copia de seguridad y fusión', () => {
  const a = demoSpot(), b = demoSpot();
  expect(parseBackup(exportBackup([a, b]))).toEqual([a, b]);
  expect(parseBackup('{"app":"otra","spots":[]}')).toEqual([]);
  const merged = mergeSpots([a], [{ ...a, name: 'Nuevo' }, b]);
  expect(merged.map((s) => s.name)).toEqual(['Nuevo', b.name]);
});

test('rechaza lugares inválidos', () => {
  const d = demoSpot();
  expect(parseSpot({ ...d, lat: 91 })).toBeNull();
  expect(parseSpot({ ...d, lat: NaN })).toBeNull();
  expect(parseSpot({ ...d, tz: 'Marte/Olimpo' })).toBeNull();
  expect(parseSpot({ ...d, name: '  ' })).toBeNull();
  expect(parseSpot({ ...d, horizon: { floor: [1], ceil: [2] } })).toBeNull();
  expect(parseSpot({ ...d, id: '"><img>' })!.id).toMatch(/^[0-9a-f]{16}$/);
});
