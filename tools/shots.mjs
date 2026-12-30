// Capturas para revisión visual y README. Uso: node tools/shots.mjs <carpeta>
import { devices, webkit } from '@playwright/test';
import { preview } from 'vite';
const out = process.argv[2] ?? 'docs';
const server = await preview({ preview: { port: 4199 } });
const b = await webkit.launch();
async function run(name, opts) {
  const c = await b.newContext({ locale: 'es-ES', timezoneId: 'Europe/Madrid', ...opts });
  const p = await c.newPage();
  await p.clock.setFixedTime(new Date('2026-04-18T17:20:00+02:00'));
  const shot = (n, fullPage = true) => p.screenshot({ path: `${out}/${name}-${n}.png`, fullPage });
  await p.goto('http://localhost:4199/');
  await shot('inicio');
  await p.getByRole('button', { name: 'Ver un ejemplo' }).click();
  await p.locator('.hero').waitFor();
  await p.waitForTimeout(300);
  await shot('lugar');
  const id = p.url().split('/').pop();
  await p.goto(`http://localhost:4199/#/horizonte/${id}`);
  await p.getByRole('heading', { name: 'A mano' }).waitFor();
  await shot('horizonte');
  await p.goto('http://localhost:4199/#/');
  await p.locator('.spots').waitFor();
  await shot('lista');
  await c.close();
}
await Promise.all([run('iphone', devices['iPhone 15']), run('oscuro', { ...devices['iPhone 15'], colorScheme: 'dark' }), run('escritorio', { viewport: { width: 1280, height: 900 } })]);
await b.close(); await server.close();
