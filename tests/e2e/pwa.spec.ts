import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

test('manifiesto e iconos válidos para instalar', async ({ page, request, baseURL }) => {
  await page.goto('./');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const m = await (await request.get(new URL(href!, baseURL).href)).json();
  expect(m).toMatchObject({ display: 'standalone', name: 'Carasol' });
  for (const i of m.icons) expect((await request.get(new URL(i.src, baseURL).href)).status()).toBe(200);
  const touch = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  expect((await request.get(new URL(touch!, baseURL).href)).headers()['content-type']).toContain('png');
});

test('funciona sin conexión tras la primera visita', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright solo automatiza service workers sin red en Chromium');
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Ver un ejemplo' }).click();
  await expect(page.locator('.hero')).toBeVisible();
  await page.reload();
  await expect(page.locator('.hero')).toBeVisible();
});

test('avisa de una versión nueva solo cuando la hay, y la aplica', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Basta con un motor: la lógica es de la app');
  let version = '';
  const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
  const server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://x').pathname.replace(/\/$/, '/index.html');
    let body: Buffer | string = readFileSync('dist' + path);
    if (path === '/sw.js') body = body.toString().replace("CACHE = 'carasol-", "CACHE = 'carasol-" + version);
    if (path === '/index.html') body = body.toString().replace('<body>', `<body data-v="${version}">`);
    res.writeHead(200, { 'content-type': types[path.split('.').pop()!] ?? 'text/plain', 'cache-control': 'no-cache' }).end(body);
  });
  await new Promise<void>((r) => server.listen(0, () => r()));
  try {
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.waitForTimeout(500);
    await expect(page.getByText('Hay una versión nueva')).toHaveCount(0);
    version = 'nueva';
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await page.getByRole('button', { name: 'Actualizar' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-v', 'nueva');
    await expect(page.getByText('Hay una versión nueva')).toHaveCount(0);
    expect(await page.evaluate(() => caches.keys())).toHaveLength(1);
  } finally { server.closeAllConnections(); server.close(); }
});
