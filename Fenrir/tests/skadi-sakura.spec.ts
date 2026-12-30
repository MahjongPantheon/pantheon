/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import type { Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC', locale: 'en-US' });
type Particle = { id: number; position: [number, number]; surface: string | null };
type Effect = {
  enabled: boolean;
  kind: 'snow' | 'sakura' | null;
  count: number;
  draws: number;
  settled: number;
  falling: number;
  blown: number;
  settlingChance: number;
  emissionRate: number;
  options: Record<'snow' | 'sakura', { available: boolean; enabled: boolean }>;
  particles: Particle[];
  surfaces: { key: string; top: number }[];
};
const option = (page: Page, kind: 'snow' | 'sakura') =>
  canvasUi(page).getByRole('checkbox', {
    name: kind === 'snow' ? 'Snow effect' : 'Sakura effect',
    exact: true,
  });
async function state(page: Page): Promise<{ effect: Effect; paints: number }> {
  return page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const data = JSON.parse(scene.client.scene_inspect());
    return { effect: data.seasonalParticles, paints: data.paintCounts.skadi_hud };
  });
}
async function open(page: Page, date = '2027-03-25T12:00:00Z', screen = 'home') {
  await page.clock.setFixedTime(new Date(date));
  await page.goto(
    new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
}

for (const [date, eligible] of [
  ['2027-03-19T23:59:59.999Z', false],
  ['2027-03-20T00:00:00.000Z', true],
  ['2027-03-31T12:00:00.000Z', true],
  ['2027-04-01T12:00:00.000Z', true],
  ['2027-04-10T23:59:59.999Z', true],
  ['2027-04-11T00:00:00.000Z', false],
  ['2027-06-15T12:00:00.000Z', false],
] as const) {
  test(`sakura ${eligible ? 'is available' : 'is disabled'} at ${date}`, async ({ page }) => {
    await open(page, date);
    await expect
      .poll(async () => (await state(page)).effect.options.sakura.available)
      .toBe(eligible);
    await expect(option(page, 'snow')).toBeHidden();
    if (eligible) {
      await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'true');
      await expect.poll(async () => (await state(page)).effect.kind).toBe('sakura');
      await expect.poll(async () => (await state(page)).effect.draws).toBeGreaterThan(0);
    } else {
      await expect(option(page, 'sakura')).toBeHidden();
      const { effect } = await state(page);
      expect(effect.enabled).toBe(false);
      expect(effect.count).toBe(0);
      expect(effect.draws).toBe(0);
    }
  });
}

test('snow and sakura have independent saved opt-outs across seasons and reloads', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('skadi.snowEnabled') === null)
      localStorage.setItem('skadi.snowEnabled', 'false');
  });
  await open(page);
  await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'true');
  expect((await state(page)).effect.options.snow.enabled).toBe(false);
  await option(page, 'sakura').click();
  await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await state(page)).effect.enabled).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('skadi.sakuraEnabled'))).toBe('false');
  await page.reload();
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'false');

  await page.clock.setFixedTime(new Date('2027-12-25T12:00:00Z'));
  await expect(option(page, 'sakura')).toBeHidden();
  await expect(option(page, 'snow')).toHaveAttribute('aria-checked', 'false');
  await option(page, 'snow').press('Space');
  await expect(option(page, 'snow')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await state(page)).effect.kind).toBe('snow');
  expect(await page.evaluate(() => localStorage.getItem('skadi.sakuraEnabled'))).toBe('false');

  await page.clock.setFixedTime(new Date('2028-03-25T12:00:00Z'));
  await expect(option(page, 'snow')).toBeHidden();
  await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'false');
  expect((await state(page)).effect.enabled).toBe(false);
  await option(page, 'sakura').press('Space');
  await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await state(page)).effect.kind).toBe('sakura');
  expect(await page.evaluate(() => localStorage.getItem('skadi.snowEnabled'))).toBe('true');
  await page.screenshot({ path: info.outputPath('separate-sakura-setting.png') });
});

test('sakura starts and stops at local midnight without a reload', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-19T12:00:00Z') });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await page.clock.runFor(32);
  await page.clock.setSystemTime(new Date('2027-03-19T23:59:59.900Z'));
  await page.clock.runFor(64);
  expect((await state(page)).effect.enabled).toBe(false);
  await page.clock.runFor(64);
  await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'true');
  expect((await state(page)).effect.kind).toBe('sakura');
  await page.clock.setSystemTime(new Date('2027-04-10T23:59:59.900Z'));
  await page.clock.runFor(64);
  expect((await state(page)).effect.kind).toBe('sakura');
  await page.clock.runFor(64);
  await expect(option(page, 'sakura')).toBeHidden();
  expect((await state(page)).effect.kind).toBeNull();
  expect((await state(page)).effect.count).toBe(0);
  expect((await state(page)).effect.draws).toBe(0);
});

for (const mode of ['zen', 'reduced motion']) {
  test(`sakura respects ${mode}`, async ({ page }) => {
    if (mode === 'zen')
      await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
    else await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expect(option(page, 'sakura')).toHaveAttribute('aria-checked', 'true');
    const { effect } = await state(page);
    expect(effect.options.sakura.available).toBe(true);
    expect(effect.enabled).toBe(false);
    expect(effect.count).toBe(0);
    expect(effect.draws).toBe(0);
  });
}

test('sakura uses pink GPU petals with the shared piling, click and release physics', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      ['warning', 'error'].includes(message.type()) &&
      /shader|GL_INVALID|uniform/i.test(message.text())
    )
      errors.push(message.text());
  });
  await page.clock.install({ time: new Date('2027-03-25T12:00:00Z') });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  const hasPile = (effect: Effect) =>
    effect.particles.some((particle) => {
      const surface = effect.surfaces.find((item) => item.key === particle.surface);
      return surface && surface.top - particle.position[1] > 3;
    });
  await page.clock.runFor(12_000);
  let before = await state(page);
  // The sparser petals accumulate more slowly than snow.
  for (let attempt = 0; attempt < 5 && !hasPile(before.effect); attempt++) {
    await page.clock.runFor(8000);
    before = await state(page);
  }
  expect(before.effect.kind).toBe('sakura');
  expect(before.effect.emissionRate).toBe(13);
  expect(before.effect.settlingChance).toBeCloseTo(0.4);
  expect(before.effect.settled).toBeGreaterThan(30);
  expect(before.effect.falling).toBeGreaterThan(0);
  expect(hasPile(before.effect)).toBe(true);
  await page.screenshot({ path: info.outputPath('sakura-petals-and-piles.png') });
  await page.clock.runFor(1000);
  const steady = await state(page);
  expect(steady.paints).toBe(before.paints);
  const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
  const shop = await canvasUi(page)
    .getByRole('button', { name: /^Wishing crystals:/ })
    .boundingBox();
  const click = [
    ((shop.x + shop.width / 2 - canvas.x) * 1280) / canvas.width,
    ((shop.y + shop.height / 2 - canvas.y) * 768) / canvas.height,
  ];
  await canvasUi(page)
    .getByRole('button', { name: /^Wishing crystals:/ })
    .click();
  await page.clock.runFor(500);
  const after = await state(page);
  expect(after.effect.blown).toBeGreaterThan(steady.effect.blown);
  const live = new Set(after.effect.surfaces.map((surface) => surface.key));
  const released = steady.effect.particles.filter(
    (particle) =>
      particle.surface &&
      !live.has(particle.surface) &&
      Math.hypot(particle.position[0] - click[0], particle.position[1] - click[1]) > 110
  );
  const falling = after.effect.particles.filter(
    (particle) => particle.surface === null && released.some((old) => old.id === particle.id)
  );
  expect(falling.length).toBeGreaterThan(0);
  await page.clock.runFor(250);
  const snapshot = await state(page);
  expect(
    snapshot.effect.particles.some((particle) => {
      const old = falling.find((item) => item.id === particle.id);
      return old && particle.position[1] > old.position[1] + 1;
    })
  ).toBe(true);
  const petals = await page.screenshot({ scale: 'css' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(async () => {
      await page.clock.runFor(32);
      return (await state(page)).effect.enabled;
    })
    .toBe(false);
  const backdrop = await page.screenshot({ scale: 'css' });
  const pinkPixels = await page.evaluate(
    async ({ petalImage, backdropImage, particles, box }) => {
      const decode = async (source: string) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + source;
        await image.decode();
        const sample = document.createElement('canvas');
        sample.width = image.width;
        sample.height = image.height;
        const context = sample.getContext('2d')!;
        context.drawImage(image, 0, 0);
        return {
          width: image.width,
          height: image.height,
          data: context.getImageData(0, 0, image.width, image.height).data,
        };
      };
      const [a, b] = await Promise.all([decode(petalImage), decode(backdropImage)]);
      let pink = 0;
      for (const particle of particles) {
        const x = Math.round(box.x + (particle.position[0] * box.width) / 1280);
        const y = Math.round(box.y + (particle.position[1] * box.height) / 768);
        if (x < 0 || y < 0 || x >= a.width || y >= a.height) continue;
        const at = (y * a.width + x) * 4;
        const delta = [0, 1, 2].reduce(
          (sum, channel) => sum + Math.abs(a.data[at + channel] - b.data[at + channel]),
          0
        );
        if (delta > 20 && a.data[at] > a.data[at + 1] + 25 && a.data[at + 2] > a.data[at + 1] + 10)
          pink++;
      }
      return pink;
    },
    {
      petalImage: petals.toString('base64'),
      backdropImage: backdrop.toString('base64'),
      particles: snapshot.effect.particles,
      box: canvas,
    }
  );
  expect(pinkPixels).toBeGreaterThan(10);
  expect(errors).toEqual([]);
});

for (const [zone, date] of [
  ['Pacific/Kiritimati', '2027-03-19T12:00:00Z'],
  ['America/Los_Angeles', '2027-04-11T06:30:00Z'],
] as const) {
  test.describe(`Spring local calendar in ${zone}`, () => {
    test.use({ timezoneId: zone });
    test('uses the local date rather than UTC', async ({ page }) => {
      await open(page, date);
      await expect(option(page, 'sakura')).toBeVisible();
      expect((await state(page)).effect.kind).toBe('sakura');
    });
  });
}

test('sakura and its checkbox stay disabled during gameplay without changing the preference', async ({
  page,
}) => {
  await open(page, '2027-03-25T12:00:00Z', 'game-actions');
  await expect(option(page, 'sakura')).toBeHidden();
  await expect(option(page, 'snow')).toBeHidden();
  const { effect } = await state(page);
  expect(effect.enabled).toBe(false);
  expect(effect.count).toBe(0);
  expect(effect.draws).toBe(0);
  expect(effect.options.sakura.enabled).toBe(true);
});

test('the sakura label follows the selected language', async ({ page, context }) => {
  await context.addCookies([
    { name: 'lng', value: 'ru', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  await page.clock.setFixedTime(new Date('2027-03-25T12:00:00Z'));
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await canvasUi(page).getByRole('button', { name: 'Настройки', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('checkbox', { name: 'Эффект сакуры', exact: true })
  ).toBeVisible();
});
