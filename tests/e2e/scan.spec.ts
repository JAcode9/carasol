import { expect, test, type Page } from '@playwright/test';
import { demoSpot, encodeShare } from '../../src/core/spots';
import { sunPosition } from '../../src/core/sun';

const NOW = new Date('2026-03-20T12:00:00+01:00');
/** Horizonte real simulado: todo a 15°, con un edificio de 40° al sureste. */
const skyline = (az: number) => (az >= 120 && az <= 160 ? 40 : 15);

async function open(page: Page, { ios = true, granted = true, sensors = true } = {}) {
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(({ ios, granted, sensors }) => {
    class DOE extends Event {}
    if (ios) (DOE as any).requestPermission = async () => (granted ? 'granted' : 'denied');
    Object.defineProperty(window, 'DeviceOrientationEvent', { value: DOE, configurable: true });
    delete (window as any).ondeviceorientationabsolute;
    delete (Window.prototype as any).ondeviceorientationabsolute;
    if (!ios) (window as any).ondeviceorientationabsolute = null;
    const c = document.createElement('canvas'); c.width = 720; c.height = 1280;
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
      const g = c.getContext('2d')!; g.fillStyle = '#8fb4d0'; g.fillRect(0, 0, 720, 1280);
      return (c as any).captureStream ? (c as any).captureStream(5) : new MediaStream();
    } } });
    const type = ios ? 'deviceorientation' : 'deviceorientationabsolute';
    (window as any).tilt = (alpha: number, beta: number, heading?: number) =>
      dispatchEvent(Object.assign(new Event(type), { alpha, beta, gamma: 0, webkitCompassHeading: heading, webkitCompassAccuracy: 10 }));
    if (sensors) (window as any).pose = setInterval(() => (window as any).tilt(0, 90), 50);
  }, { ios, granted, sensors });
  await page.goto('./#s=' + encodeShare({ ...demoSpot(), name: 'Prueba' }));
  await page.getByRole('button', { name: 'Guardar en mis lugares' }).click();
  await page.getByRole('link', { name: 'Cambiar lo que tapa el sol' }).click();
  await page.getByRole('link', { name: 'Escanear con el móvil' }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();
}

/** Gira 360° siguiendo el perfil; `offset` = rumbo real menos rumbo del giroscopio. */
async function sweep(page: Page, offset: number) {
  const b = (await page.locator('.hold').boundingBox())!;
  await page.evaluate(() => clearInterval((window as any).pose));
  const pts = Array.from({ length: 361 }, (_, az) => [(((offset - az) % 360) + 360) % 360, 90 + skyline(az % 360)]);
  await page.evaluate(([a, be]) => (window as any).tilt(a, be), pts[0]);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.evaluate((ps) => { for (const [a, be] of ps) (window as any).tilt(a, be); }, pts);
  await page.mouse.up();
}
const profile = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('carasol.spots.v1')!)[0].horizon);
function check(h: { floor: number[] }) {
  h.floor.forEach((v, i) => {
    const az = i * 2;
    if ([120, 160].some((e) => Math.abs(az - e) <= 4)) return; // Los bordes caen entre dos casillas.
    expect(v, `azimut ${az}`).toBeCloseTo(skyline(az), 0);
  });
}

test('iPhone: brújula con el móvil plano y barrido completo', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { name: 'Pon el móvil plano' })).toBeVisible();
  await page.evaluate(() => {
    clearInterval((window as any).pose);
    // Plano, alpha 0 (norte del giroscopio) y brújula en 73°.
    for (let i = 0; i < 45; i++) (window as any).tilt(0, 3, 73 + (i % 2 ? 1 : -1));
  });
  await expect(page.locator('.hold')).toBeVisible();
  await sweep(page, 73);
  await expect(page.getByRole('button', { name: 'Guardar 100 %' })).toBeEnabled();
  await page.evaluate(() => (window as any).tilt(300, 105));
  await page.waitForTimeout(300);
  await page.screenshot({ path: test.info().outputPath('escaneo.png') });
  await page.getByRole('button', { name: 'Guardar 100 %' }).click();
  await expect(page.locator('.hero')).toBeVisible();
  check(await profile(page));
});

test('iPhone: el ajuste con el sol corrige lo ya trazado', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Saltar y ajustar con el sol' }).click();
  await sweep(page, 50); // Sin brújula: todo queda girado 50°.
  const sun = sunPosition(NOW.getTime(), 36.53, -6.29);
  await page.evaluate(([a, b]) => (window as any).tilt(a, b), [(((50 - sun.az) % 360) + 360) % 360, 90 + sun.alt - 25]);
  await page.getByRole('button', { name: 'Ajustar con el sol' }).click();
  await expect(page.getByText('Ahí no debería estar el sol')).toBeVisible();
  await page.evaluate(([a, b]) => (window as any).tilt(a, b), [(((50 - sun.az) % 360) + 360) % 360, 90 + sun.alt]);
  await page.getByRole('button', { name: 'Ajustar con el sol' }).click();
  await expect(page.getByText('50° de corrección')).toBeVisible();
  await page.getByRole('button', { name: /^Guardar/ }).click();
  await expect(page.locator('.hero')).toBeVisible();
  check(await profile(page));
});

test('Android: brújula absoluta, sin paso previo', async ({ page }) => {
  await open(page, { ios: false });
  await expect(page.locator('.hold')).toBeVisible();
  await sweep(page, 0);
  await page.getByRole('button', { name: /^Guardar/ }).click();
  await expect(page.locator('.hero')).toBeVisible();
  check(await profile(page));
});

test('permiso denegado y equipo sin sensores ofrecen dibujar a mano', async ({ page }) => {
  await open(page, { granted: false });
  await expect(page.getByRole('alert')).toContainText('Sin permiso de movimiento');
  await page.getByRole('link', { name: 'Dibujar a mano' }).click();
  await expect(page.getByRole('heading', { name: 'A mano' })).toBeVisible();
});

test('sin sensores', async ({ page }) => {
  await open(page, { ios: false, sensors: false });
  await expect(page.getByRole('alert')).toContainText('No llegan datos', { timeout: 10000 });
});
