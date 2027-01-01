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

import { authUi, createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { createServer, request as httpRequest } from 'node:http';
import { createHash } from 'node:crypto';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { observeSkadiSocket } from './utils/skadi-socket';

withScreenshotsOnTestFail();
test.use({ addonEnabled: false });

async function pwaProxy(fixtures = new Map<string, string>()) {
  const target = new URL(process.env.SKADI_PWA_URL!);
  // Loopback is a secure context for a real service worker over local HTTP.
  const requests: string[] = [];
  const proxy = createServer((req, res) => {
    requests.push(req.url ?? '/');
    const fixture = fixtures.get(new URL(req.url ?? '/', target).pathname);
    if (fixture !== undefined) {
      res.writeHead(200, {
        'content-type': 'application/octet-stream',
        'cache-control': 'no-store',
        date: new Date(0).toUTCString(),
      });
      res.end(fixture);
      return;
    }
    const upstream = httpRequest(
      new URL(req.url ?? '/', target),
      { method: req.method, headers: { ...req.headers, host: target.host } },
      (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(res);
      }
    );
    upstream.on('error', () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });
  await new Promise<void>((resolve) => {
    proxy.listen(0, '127.0.0.1', resolve);
  });
  const address = proxy.address();
  if (!address || typeof address === 'string') throw new Error('Missing proxy address');
  const origin = `http://127.0.0.1:${address.port}`;
  return {
    origin,
    requests,
    close: async () => {
      proxy.closeAllConnections();
      await new Promise<void>((resolve) => {
        proxy.close(() => resolve());
      });
    },
  };
}

async function cachedResources() {
  const urls: string[] = [];
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    urls.push(...(await cache.keys()).map((entry) => entry.url.split('?')[0]));
  }
  return urls;
}

async function controlled() {
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller)
    await new Promise<void>((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
    });
}

test('PWA-002: Skadi is installable, caches its graphics and opens offline', async ({
  page,
  context,
  request,
}, info) => {
  test.setTimeout(90_000);
  test.skip(!process.env.SKADI_PWA_URL, 'Run with Skadi/tests/pwa.sh against a production preview');
  const proxy = await pwaProxy();
  const { origin } = proxy;
  // Njord's development CORS policy accepts Pantheon hostnames. Forward real
  // polling requests with that origin, then expose them to this loopback client.
  await page.route('**/socket.io/**', async (route) => {
    const response = await route.fetch({
      headers: { ...route.request().headers(), origin: new URL(process.env.SKADI_URL!).origin },
    });
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'access-control-allow-origin': origin },
    });
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const sceneErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('Scene initialization failed'))
      sceneErrors.push(message.text());
  });
  const matchmaking: string[] = [];
  let lobbyEntered = false;
  observeSkadiSocket(page, {
    received: (incoming) => {
      if (incoming.some(([name]) => name === 'lobbyEntered')) lobbyEntered = true;
    },
    sent: (outgoing) => {
      for (const [name] of outgoing) if (name === 'requestMatchmaking') matchmaking.push(name);
    },
  });
  try {
    const [person] = await createTestAccounts(request, 1);
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto(origin);
    await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible({
      timeout: 20_000,
    });
    const manifest = await page.evaluate(async () => {
      const source = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href;
      return (await fetch(source)).json();
    });
    expect(manifest).toMatchObject({
      short_name: 'Little Sparrow',
      display: 'fullscreen',
      start_url: '/',
    });
    expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual([
      '192x192',
      '512x512',
    ]);
    await page.evaluate(controlled);
    const session = await context.newCDPSession(page);
    expect((await session.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);
    const downloadedArtwork = await page.evaluate(() =>
      [...new Set(performance.getEntriesByType('resource').map((entry) => entry.name))].filter(
        (url) => url.endsWith('.avif')
      )
    );
    // All small avatar cards are mandatory outside Zen; full portraits and game assets remain lazy.
    expect(downloadedArtwork.filter((url) => url.includes('Avatar-'))).toHaveLength(37);
    expect(downloadedArtwork.filter((url) => url.includes('mahjong-cafe-anime-'))).toHaveLength(1);
    expect(downloadedArtwork).toHaveLength(38);
    const iconLinks = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
    expect(iconLinks).toHaveLength(2);
    await expect
      .poll(() => page.evaluate(cachedResources))
      .toEqual(
        expect.arrayContaining([
          ...downloadedArtwork,
          ...iconLinks,
          new URL('/ASSETS-LICENSE.txt', origin).href,
          ...manifest.icons.map((icon: { src: string }) => new URL(icon.src, origin).href),
        ])
      );
    const cached = await page.evaluate(cachedResources);
    expect(cached.filter((url) => /\.(glb|mp3|wav)(\?|$)/.test(url))).toHaveLength(0);
    expect(cached.filter((url) => url.endsWith('.avif'))).toHaveLength(38);
    await context.setOffline(true);
    const offline = await page.reload();
    expect(offline?.fromServiceWorker()).toBe(true);
    await expect(page.locator('.applicationCanvas')).toBeVisible();
    await expect(page.locator('.skadiLoginOverlay')).toBeVisible();
    const assetLicense = await page.evaluate(async () => {
      const response = await fetch('/ASSETS-LICENSE.txt');
      return { ok: response.ok, text: await response.text() };
    });
    expect(assetLicense.ok).toBe(true);
    expect(assetLicense.text).toContain('CC-BY-SA-4.0');
    expect(assetLicense.text).toContain('Copyright 2011 The Alice Project Authors');
    expect(assetLicense.text).toContain('MAHJONG TILE ART — GNU GENERAL PUBLIC LICENSE VERSION 3');
    await page.screenshot({ path: info.outputPath('offline-shell.png') });
    await context.setOffline(false);
    // The secure loopback preview does not share Pantheon's cookie domain.
    // Native iframe login is covered on the real sibling domains in skadi-accounts.
    const authorization = await request.post(
      new URL('/v2/common.Frey/Authorize', process.env.FREY_URL).href,
      { data: { email: person.email, password: person.password } }
    );
    await expect(authorization).toBeOK();
    const identity = await authorization.json();
    await context.addCookies([
      { name: 'pid', value: String(identity.personId), url: origin },
      { name: 'auth', value: identity.authToken, url: origin },
    ]);
    await page.reload();
    await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).press('Enter');
    await expect.poll(() => lobbyEntered).toBe(true);
    await canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true }).press('Enter');
    try {
      await expect(
        canvasUi(page).getByRole('button', { name: 'Ready to play', exact: true })
      ).toBeVisible({ timeout: 20_000 });
    } catch (error) {
      await info.attach('game-startup', {
        body: JSON.stringify({ errors, sceneErrors, matchmaking }),
        contentType: 'application/json',
      });
      throw error;
    }
    await page.screenshot({ path: info.outputPath('production-game.png') });
    expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await proxy.close();
  }
});

test('PWA-004: immutable media survives age, cache growth and offline reuse until its filename changes', async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  test.skip(!process.env.SKADI_PWA_URL, 'Run with Skadi/tests/pwa.sh against a production preview');
  const fixtures = new Map<string, string>();
  const add = (name: string, extension: string, contents: string) => {
    const hash = createHash('sha256').update(contents).digest('hex').slice(0, 8);
    const path = `/assets/pwa-retain-${name}-${hash}.${extension}`;
    fixtures.set(path, contents);
    return path;
  };
  const media = ['avif', 'png', 'svg', 'glb', 'mp3', 'wav', 'woff2', 'webm'].map((extension) =>
    add(extension, extension, `Original ${extension} contents`)
  );
  const artwork = Array.from({ length: 270 }, (_, index) =>
    add(String(index), 'svg', `Artwork ${index}`)
  );
  const paths = [...media, ...artwork];
  const originals = paths.map((path) => fixtures.get(path)!);
  const proxy = await pwaProxy(fixtures);
  const fetchMedia = (urls: string[]) =>
    page.evaluate(
      async (sources) =>
        Promise.all(
          sources.map(async (source) => {
            const response = await fetch(source, { cache: 'no-store' });
            if (!response.ok) throw new Error(`Media fetch failed: ${response.status}`);
            return response.text();
          })
        ),
      urls
    );
  const downloads = () => proxy.requests.filter((url) => url.startsWith('/assets/pwa-retain-'));
  try {
    await page.goto(proxy.origin);
    await expect(page.locator('.skadiLoginOverlay')).toBeVisible({ timeout: 20000 });
    await page.evaluate(controlled);
    expect(await fetchMedia(paths)).toEqual(originals);
    await expect
      .poll(() => page.evaluate(cachedResources))
      .toEqual(expect.arrayContaining(paths.map((path) => new URL(path, proxy.origin).href)));
    expect(downloads()).toHaveLength(paths.length);
    // Even old Date headers and more than 256 entries must not trigger refetching.
    fixtures.set(media[0], 'Changed server bytes under the same filename');
    expect(await fetchMedia(paths)).toEqual(originals);
    expect(await fetchMedia([media[0] + '?irrelevant=1'])).toEqual([originals[0]]);
    expect(downloads()).toHaveLength(paths.length);
    const updated = add('avif', 'avif', 'Updated avif contents');
    expect(await fetchMedia([updated])).toEqual(['Updated avif contents']);
    expect(downloads()).toHaveLength(paths.length + 1);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.skadiLoginOverlay')).toBeVisible();
    expect(await fetchMedia(paths)).toEqual(originals);
    expect(await fetchMedia([updated])).toEqual(['Updated avif contents']);
    const range = await page.evaluate(async (source) => {
      const response = await fetch(source, { headers: { Range: 'bytes=0-7' }, cache: 'no-store' });
      return {
        status: response.status,
        range: response.headers.get('content-range'),
        body: await response.text(),
      };
    }, media[4]);
    expect(range).toEqual({
      status: 206,
      range: `bytes 0-7/${originals[4].length}`,
      body: originals[4].slice(0, 8),
    });
    expect(downloads()).toHaveLength(paths.length + 1);
  } finally {
    await context.setOffline(false);
    await proxy.close();
  }
});

test('PWA-003: Zen installation and offline reload fetch no loading backgrounds or avatars', async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  test.skip(!process.env.SKADI_PWA_URL, 'Run with Skadi/tests/pwa.sh against a production preview');
  const proxy = await pwaProxy();
  await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
  try {
    await page.goto(proxy.origin);
    await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible({
      timeout: 20000,
    });
    await expect(page.locator('html')).toHaveAttribute('data-zen-mode', 'true');
    await page.evaluate(controlled);
    expect(proxy.requests.filter((url) => url.endsWith('.avif'))).toEqual([]);
    expect((await page.evaluate(cachedResources)).filter((url) => url.endsWith('.avif'))).toEqual(
      []
    );
    await context.setOffline(true);
    expect((await page.reload())?.fromServiceWorker()).toBe(true);
    await expect(page.locator('.skadiLoginOverlay')).toBeVisible();
    await expect(page.locator('#skadi-bootstrap')).toHaveCount(0);
    expect(proxy.requests.filter((url) => url.endsWith('.avif'))).toEqual([]);
  } finally {
    await context.setOffline(false);
    await proxy.close();
  }
});

for (const style of ['original', 'aligned']) {
  test(`PWA-005: a first direct game load retains ${style}${style === 'original' ? ' annotated' : ''} artwork and its prepared models, sound and tile layout offline`, async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    test.skip(
      !process.env.SKADI_PWA_URL,
      'Run with Skadi/tests/pwa.sh against a production preview'
    );
    const proxy = await pwaProxy();
    await page.addInitScript((value) => {
      localStorage.setItem('skadi.tileArtwork', value);
      localStorage.setItem('skadi.tileLabels', String(value === 'original'));
    }, style);
    await page.setViewportSize({ width: 960, height: 576 });
    const board = () =>
      page.locator('canvas.applicationCanvas').evaluate((canvas) => {
        const native = canvas as HTMLCanvasElement & {
          skadiScene(): { tiles: { id: number; side: number; zone: string; matrix: number[] }[] };
        };
        return native.skadiScene().tiles.map(({ id, side, zone, matrix }) => ({
          id,
          side,
          zone,
          matrix,
        }));
      });
    const artwork = () => page.screenshot({ clip: { x: 158, y: 480, width: 675, height: 80 } });
    const ready = () =>
      expect(canvasUi(page).getByRole('button', { name: 'Settings', exact: true })).toBeVisible({
        timeout: 20_000,
      });
    try {
      await page.goto(proxy.origin + '/?preview=initial-deal');
      await ready();
      await page.evaluate(controlled);
      await page.waitForLoadState('networkidle');
      const audio = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((url) => new URL(url).pathname.endsWith('.mp3'))
      );
      expect(audio.length).toBeGreaterThan(10);
      await expect
        .poll(async () =>
          (await page.evaluate(cachedResources)).filter((url) => url.endsWith('.glb'))
        )
        .toHaveLength(4);
      await expect
        .poll(() => page.evaluate(cachedResources))
        .toEqual(expect.arrayContaining(audio));
      const atlasPath = new RegExp(`/assets/tile-values-${style}-`);
      await expect
        .poll(async () => (await page.evaluate(cachedResources)).some((url) => atlasPath.test(url)))
        .toBe(true);
      const before = await board();
      const beforeArtwork = await artwork();
      await context.setOffline(true);
      expect((await page.reload())?.fromServiceWorker()).toBe(true);
      await ready();
      expect(await board()).toEqual(before);
      expect((await artwork()).equals(beforeArtwork)).toBe(true);
    } finally {
      await context.setOffline(false);
      await proxy.close();
    }
  });
}
