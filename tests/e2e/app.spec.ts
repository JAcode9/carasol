import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { demoSpot, encodeShare } from '../../src/core/spots';

const errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.clock.setFixedTime(new Date('2026-06-21T13:00:00+02:00'));
});
test.afterEach(() => expect(errors).toEqual([]));

const demo = async (page: Page) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ver un ejemplo' }).click();
  await expect(page.getByRole('heading', { name: 'Terraza de ejemplo' })).toBeVisible();
};
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('carasol.spots.v1') ?? '[]'));

test('crear un lugar con plantilla, ver el resultado, recargar y eliminar', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Añadir un lugar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('alert')).toContainText('nombre');
  await page.getByLabel('Nombre').fill('Balcón este');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('alert')).toContainText('ubicación');
  await page.getByLabel('O elige una ciudad').selectOption('Cádiz');
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.getByLabel('Mira hacia el').selectOption('Este');
  await page.getByLabel(/Altura del edificio/).fill('0');
  await page.getByRole('button', { name: 'Aplicar plantilla' }).click();
  await page.getByRole('button', { name: 'Guardar y ver el sol' }).click();

  await expect(page.locator('.hero')).toContainText('Al sol');
  // En el solsticio, un muro con cara al este pierde el sol hacia el mediodía solar (14:27 CEST).
  await expect(page.locator('.hero')).toContainText(/hasta las 14:2\d/);
  await page.reload();
  await expect(page.locator('.hero')).toContainText('Al sol');

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('¿A qué horas te da el sol?')).toBeVisible();
  expect(await stored(page)).toEqual([]);
});

test('ubicación del dispositivo', async ({ page, context, browserName }) => {
  if (browserName !== 'firefox') await context.grantPermissions(['geolocation']);
  else await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (ok) => ok({ coords: { latitude: 36.53, longitude: -6.29 } } as GeolocationPosition);
  });
  await context.setGeolocation({ latitude: 36.53, longitude: -6.29 });
  await page.goto('./#/nuevo');
  await page.getByLabel('Nombre').fill('Aquí');
  await page.getByRole('button', { name: 'Usar mi ubicación' }).click();
  await expect(page.getByText('Ubicación lista.')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Guardar y ver el sol' }).click();
  expect((await stored(page))[0]).toMatchObject({ name: 'Aquí', lat: 36.53, lon: -6.29, tz: 'Europe/Madrid' });
});

test('dibujar a mano cambia el perfil y se puede deshacer', async ({ page }) => {
  await page.goto('./#/nuevo');
  await page.getByLabel('Nombre').fill('Patio');
  await page.getByLabel('O elige una ciudad').selectOption('Madrid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  const svg = page.locator('.panorama svg');
  const draw = async () => {
    await svg.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const b = (await svg.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.1, b.y + 60);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.5, b.y + 60, { steps: 4 });
    await page.mouse.move(b.x + b.width * 0.9, b.y + 60, { steps: 4 });
    await page.mouse.up();
  };
  const summary = page.getByText(/Sol directo: .* 21 de junio/);
  const before = await summary.textContent();
  await draw();
  await expect(summary).not.toHaveText(before!);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(summary).toHaveText(before!);
  await draw();
  await page.getByRole('button', { name: 'Guardar y ver el sol' }).click();
  const [s] = await stored(page);
  expect(s.horizon.floor[90]).toBeGreaterThan(60); // Sur tapado.
  expect(s.horizon.floor[0]).toBe(0); // Norte intacto.
});

test('fecha, hora y mapa anual mueven el momento mostrado', async ({ page }) => {
  await demo(page);
  await page.getByLabel('Fecha').fill('2026-12-21');
  await page.getByLabel('Fecha').blur();
  await expect(page.getByRole('heading', { name: '21 de diciembre' })).toBeVisible();
  await page.getByLabel(/^Hora/).fill('720');
  await expect(page.getByText('Hora: 12:00')).toBeVisible();
  const plot = page.locator('.carpet-plot');
  const b = (await plot.boundingBox())!;
  await plot.click({ position: { x: b.width * 0.25, y: b.height / 2 } });
  await expect(page.locator('.readout')).toContainText(/(marzo|abril), \d\d:\d\d: (al sol|en sombra|de noche)/);
  await page.getByRole('button', { name: 'Volver a ahora' }).click();
  await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
});

test('el mapa anual no contradice al estado exacto', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-04-18T17:20:00+02:00'));
  await demo(page);
  await expect(page.locator('.hero')).toContainText('le da a las 17:23');
  await expect(page.locator('.readout')).toHaveText('18 de abril, 17:20: en sombra');
});

test('importar un enlace, con nombre hostil incluido', async ({ page }) => {
  const spot = { ...demoSpot(), name: '<img src=x onerror=alert(1)>' };
  await page.goto('./#s=' + encodeShare(spot));
  await expect(page.getByRole('heading', { name: spot.name })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar en mis lugares' }).click();
  await expect(page.locator('.hero')).toBeVisible();
  expect(await stored(page)).toHaveLength(1);
  await page.goto('./#s=roto');
  await expect(page.getByRole('heading', { name: 'Enlace no válido' })).toBeVisible();
});

test('copia de seguridad: guardar, borrar y recuperar', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  await demo(page);
  await page.goto('./#/ajustes');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar copia' }).click()]);
  const text = readFileSync(await dl.path(), 'utf8');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const input = page.locator('input[type=file]');
  await input.setInputFiles({ name: 'mala.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('no es una copia de Carasol')).toBeVisible();
  await input.setInputFiles({ name: 'buena.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByText('1 lugar recuperado')).toBeVisible();
  expect(await stored(page)).toHaveLength(1);
});

test('comparar ordena de más a menos sol', async ({ page }) => {
  await demo(page);
  await page.goto('./#/nuevo');
  await page.getByLabel('Nombre').fill('Azotea despejada');
  await page.getByLabel('O elige una ciudad').selectOption('Cádiz');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Guardar y ver el sol' }).click();
  await page.goto('./#/comparar');
  await expect(page.locator('.card h2')).toHaveText(['Azotea despejada', 'Terraza de ejemplo']);
});

test('accesibilidad (axe) y sin desbordes en claro y oscuro', async ({ page }) => {
  test.setTimeout(60000);
  await demo(page);
  const id = (await stored(page))[0].id;
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const r of ['', 'nuevo', 'ajustes', 'comparar', `lugar/${id}`, `editar/${id}`, `horizonte/${id}`, `escanear/${id}`]) {
      await page.goto('./#/' + r);
      await expect(page.locator('h1')).toBeAttached();
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target + ' ' + n.failureSummary).join(' | ')}`), `${r} ${colorScheme}`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), r).toBeLessThanOrEqual(0);
    }
  }
});
