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

import { chromium } from '../../Fenrir/node_modules/@playwright/test/index.mjs';
import { server } from '../web/serve.mjs';
import { mkdir, readFile } from 'node:fs/promises';
import { once } from 'node:events';
import assert from 'node:assert/strict';

await mkdir('test-results', { recursive: true });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
// Keep the loopback server for the offline test, which needs a secure context.
const origin =
  process.env.SKADI_RUST_COMPOSE === '1'
    ? 'http://skadi.pantheon.local'
    : 'http://skadi.pantheon.local:' + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--enable-unsafe-swiftshader', '--host-resolver-rules=MAP *.pantheon.local 127.0.0.1'],
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 960, height: 576 } });
page.on('pageerror', (err) => {
  errors.push(err.message);
  console.error(err.message);
});
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') console.error(msg.text().slice(0, 320));
  if (msg.type() === 'error' && !msg.text().includes('Cookie domain does not match'))
    errors.push(msg.text().slice(0, 180));
});
page.on('response', (res) => {
  if (res.status() >= 400) console.error(res.status(), res.url());
});
// The turn glow and dora sheen are animated. Compare a static hand crop plus
// the complete physical layout when checking context/offline restoration.
const tileArtwork = () => page.screenshot({ clip: { x: 158, y: 480, width: 675, height: 80 } });
const physicalLayout = () =>
  page
    .locator('canvas')
    .evaluate((c) => c.skadiScene().tiles.map((p) => [p.id, p.side, p.zone, p.matrix]));
// Fenrir uses semantic names; this standalone checker addresses native commands.
const controls = () =>
  page
    .locator('canvas')
    .evaluate((c) =>
      c.skadiControls?.().map((node) => ({ ...node, name: node.command ?? node.name }))
    );
const wait = async (name) =>
  page.waitForFunction(
    (controlName) =>
      document
        .querySelector('canvas')
        ?.skadiControls?.()
        .some((c) => (c.command ?? c.name) === controlName),
    name,
    { timeout: 15000 }
  );
const click = async (name, horizontalFraction = 0.5) => {
  await wait(name);
  const control = (await controls()).find((c) => c.name === name);
  const [x, y, w, h] = control.rect;
  await page.mouse.click(0.75 * (x + w * horizontalFraction), 0.75 * (y + h / 2));
};
const shot = async (label) => {
  await page.screenshot({ path: 'test-results/' + label + '.png' });
  console.log('Captured', label);
};
async function open(name) {
  await page.goto(origin + '/?preview=' + name);
  await page.waitForFunction(() => !document.getElementById('skadi-bootstrap'), undefined, {
    timeout: 12500,
  });
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => !document.querySelector('canvas').skadiStatus().loading);
  if (name === 'ron' || name === 'tsumo') await page.waitForTimeout(900);
  await shot(name);
}
try {
  assert.match(await readFile('dist/sw.js', 'utf8'), /skadi_rust_bg-.*?\.wasm/);
  for (const name of process.argv.slice(2).length
    ? process.argv.slice(2)
    : [
        'initial-deal',
        'late-round',
        'round-reset',
        'home',
        'lobby',
        'characters',
        'shop-backgrounds',
        'greeting',
        'ron',
        'cut-in',
        'actions',
        'riichi',
        'stickers',
        'session',
        'multi-ron',
        'replay',
        'recovery',
        'offline',
        'zen',
        'compare',
      ]) {
    if (name === 'compare') {
      await page.goto(new URL('./compare.html', import.meta.url).href);
      const scenes = page.locator('select');
      for (let i = 0; i < (await scenes.locator('option').count()); i++) {
        await scenes.selectOption(String(i));
        await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
      }
      await page.getByText('Overlay', { exact: true }).click();
      await page.locator('input').fill('40');
      assert.equal(
        await page.locator('main').evaluate((el) => el.style.getPropertyValue('--split')),
        '40%'
      );
      continue;
    }
    if (name === 'recovery') {
      await open('initial-deal');
      const beforeArt = await tileArtwork(),
        beforeLayout = await physicalLayout();
      await page.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const c = document.querySelector('canvas');
            const ext = c.getContext('webgl2').getExtension('WEBGL_lose_context');
            if (!ext) {
              reject(Error('WebGL context loss unsupported'));
              return;
            }
            c.addEventListener(
              'webglcontextrestored',
              () => requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
              { once: true }
            );
            c.addEventListener(
              'webglcontextlost',
              () => setTimeout(() => ext.restoreContext(), 150),
              { once: true }
            );
            ext.loseContext();
          })
      );
      await wait('tile:0');
      await shot('restored');
      assert.ok(
        beforeArt.equals(await tileArtwork()),
        'Context restoration must preserve tile artwork'
      );
      assert.deepEqual(
        await physicalLayout(),
        beforeLayout,
        'Context restoration must preserve all tile transforms'
      );
      await page.setViewportSize({ width: 576, height: 960 });
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          })
      );
      await wait('tile:0');
      assert.ok(!(await controls()).some((control) => control.name === 'orientation-required'));
      await shot('portrait');
      await page.setViewportSize({ width: 960, height: 576 });
      await wait('tile:0');
      await click('settings');
      await page.waitForFunction(
        () => document.querySelector('canvas').skadiStatus().music === 'audio/game'
      );
      await click('sound:music:0');
      await click('volume:voices', 0.9);
      await page.waitForFunction(
        () => JSON.parse(localStorage.getItem('skadi.audio') ?? '{}').voicesVolume === 0.9
      );
      assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')).music),
        false
      );
      await page.reload();
      await wait('settings');
      await click('settings');
      await shot('settings-persisted');
      await click('language:ru');
      await page.waitForFunction(() => document.documentElement.lang.startsWith('ru'));
      await shot('russian');
      await click('language:en');
      await page.waitForFunction(() => document.documentElement.lang.startsWith('en'));
      await page.evaluate(() => localStorage.removeItem('skadi.audio'));
      continue;
    }
    if (name === 'offline') {
      const url = 'http://127.0.0.1:' + server.address().port + '/?preview=initial-deal';
      await page.goto(url);
      await wait('tile:0');
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      await page.waitForLoadState('networkidle');
      await page.waitForFunction(async () => {
        const cache = await caches.open('skadi-resources');
        return (await cache.keys()).some((r) => r.url.includes('/assets/tile-values-original-'));
      });
      await shot('online');
      const beforeArt = await tileArtwork(),
        beforeLayout = await physicalLayout();
      await page.context().setOffline(true);
      try {
        await page.reload();
        await wait('tile:0');
        await shot('offline');
        assert.ok(
          beforeArt.equals(await tileArtwork()),
          'Offline reload must preserve tile artwork'
        );
        assert.deepEqual(
          await physicalLayout(),
          beforeLayout,
          'Offline reload must preserve all tile transforms'
        );
      } finally {
        await page.context().setOffline(false);
      }
      continue;
    }
    if (name === 'zen') {
      const urls = [];
      const capture = (req) => urls.push(req.url());
      page.on('request', capture);
      await page.goto(origin + '/?preview=home');
      await page.evaluate(() => localStorage.setItem('skadi.zenMode', 'true'));
      urls.length = 0;
      await page.goto(origin + '/?preview=initial-deal');
      await wait('tile:0');
      await shot('zen');
      await click('settings');
      await wait('close');
      await page.waitForLoadState('networkidle');
      await shot('zen-settings');
      page.off('request', capture);
      const unwanted = urls.filter(
        (url) =>
          /Avatar-|(?:female|male)\d+(_bond)?-|mahjong-cafe|lobby-.*mp3|game-.*mp3/.test(url) &&
          !url.includes('characters/male1/')
      );
      assert.deepEqual(unwanted, []);
      for (const url of urls.filter((u) => /riichi-.*mp3/.test(u))) {
        assert.deepEqual(
          await readFile('dist' + new URL(url).pathname),
          await readFile('./assets/characters/male1/riichi.mp3')
        );
      }
      await page.evaluate(() => localStorage.removeItem('skadi.zenMode'));
      continue;
    }
    if (['guest', 'live', 'round', 'match'].includes(name)) {
      await page.goto(origin);
      const form = page.frameLocator('iframe');
      const guest = form.getByRole('radio', { name: "I'd like to play anonymously" });
      await guest.waitFor({ timeout: 60000 });
      await shot('login');
      await guest.click();
      await form.getByTestId('forseti-login-continue').click();
      await wait('ai');
      await shot('guest');
      if (name === 'guest') {
        await click('compose');
        await page.keyboard.type('draft: 42');
        await page.waitForFunction(
          () => document.querySelector('canvas').skadiStatus().draftLength === 9
        );
        await click('watch');
        await page.waitForFunction(
          () => document.querySelector('canvas').skadiStatus().screen === 'watch'
        );
        await shot('watch-list');
        await click('back');
        await wait('ai');
        assert.equal(await page.locator('canvas').evaluate((c) => c.skadiStatus().draftLength), 9);
        await shot('draft');
        continue;
      }
      await click('ai');
      await wait('ready');
      await shot('welcome');
      await click('ready');
      await page.waitForFunction(() =>
        document
          .querySelector('canvas')
          .skadiControls()
          .some((x) => x.name.startsWith('tile:'))
      );
      await page.waitForFunction(
        () => document.querySelector('canvas').skadiStatus().legal.length >= 13
      );
      await shot('live');
      const match = () =>
        page.evaluate(() => JSON.parse(localStorage.getItem('skadi.guest')).matchId);
      const id = await match();
      assert.ok(id);
      await page.reload();
      await page.waitForFunction(() =>
        document
          .querySelector('canvas')
          ?.skadiControls?.()
          .some((x) => x.name.startsWith('tile:'))
      );
      assert.equal(await match(), id);
      await shot('reconnected');
      await click('auto:passMelds');
      await page.waitForFunction(
        () => document.querySelector('canvas').skadiStatus().canDiscard,
        undefined,
        { timeout: 45000 }
      );
      const status = () => page.locator('canvas').evaluate((c) => c.skadiStatus());
      const tile = (await status()).legal.at(-1);
      assert.ok(Number.isInteger(tile));
      await click('tile:' + tile);
      await page.waitForFunction(
        (discardedId) =>
          document.querySelector('canvas').skadiStatus().river?.includes(discardedId),
        tile,
        { timeout: 8000 }
      );
      console.log('Server accepted discard', tile);
      await shot('discarded');
      await click('auto:drawDiscard');
      await page.waitForFunction(
        () => document.querySelector('canvas').skadiStatus().river.length >= 2,
        undefined,
        { timeout: 45000 }
      );
      await shot('automated');
      if (name === 'match') {
        // Keep the same guest and server connection through all round boundaries.
        const end = Date.now() + 25 * 60000;
        let rounds = 0;
        while (Date.now() < end) {
          await page.waitForFunction(
            () =>
              document
                .querySelector('canvas')
                .skadiControls()
                .some((c) => ['continue', 'winnerNext', 'dismiss'].includes(c.name)),
            undefined,
            { timeout: 210000 }
          );
          const actions = (await controls()).map((c) => c.name);
          if (actions.includes('dismiss')) break;
          if (actions.includes('winnerNext')) {
            await click('winnerNext');
            continue;
          }
          await shot('match-round-' + ++rounds);
          await click('continue');
          await page.waitForFunction(
            () =>
              !document
                .querySelector('canvas')
                .skadiControls()
                .some((c) => c.name === 'continue')
          );
        }
        await wait('dismiss');
        await shot('match-final');
        await click('dismiss');
        await page.waitForFunction(() =>
          document
            .querySelector('canvas')
            .skadiControls()
            .some((c) => ['lobby:0', 'ai'].includes(c.name))
        );
        await shot('after-match');
      }
      if (name === 'round') {
        await page.waitForFunction(
          () =>
            document
              .querySelector('canvas')
              .skadiControls()
              .some((c) => ['continue', 'winnerNext'].includes(c.name)),
          undefined,
          { timeout: 210000 }
        );
        await shot('round-end');
        for (let i = 0; i < 3 && (await controls()).some((c) => c.name === 'winnerNext'); i++)
          await click('winnerNext');
        await wait('continue');
        await shot('round-score');
        await click('continue');
        await page.waitForFunction(
          () => document.querySelector('canvas').skadiStatus().remaining >= 65,
          undefined,
          { timeout: 30000 }
        );
        await shot('next-round');
      }
      continue;
    }
    if (name === 'replay') {
      await page.route(origin + '/fixture.json', (route) =>
        route.fulfill({
          path: '../Common/replay/testdata/usual.json',
          contentType: 'application/json',
        })
      );
      await page.goto(origin + '/replay?url=/fixture.json');
      await wait('next');
      const playback = () => page.locator('canvas').evaluate((c) => c.skadiStatus());
      await page.waitForFunction(() => document.querySelector('canvas').skadiStatus().cursor > 0);
      const start = await playback();
      await shot('replay');
      await click('next');
      assert.ok((await playback()).cursor > start.cursor);
      await click('hands');
      await click('seat:1');
      assert.equal((await playback()).seat, 1);
      await click('rounds');
      await wait('seek:0');
      await shot('rounds');
      await click('seek:0');
      await wait('prev');
      await click('play');
      await page.waitForTimeout(1700);
      await shot('autoplay');
      assert.ok((await playback()).cursor > start.cursor);
      await click('play');
      await click('nextRound');
      await click('prevRound');
      await click('wall');
      await shot('wall');
      continue;
    }
    await open(name);
    if (name === 'initial-deal') {
      assert.equal((await controls()).filter((c) => c.name.startsWith('tile:')).length, 14);
      await click('settings');
      await wait('close');
      await shot('settings');
      await click('close');
      await wait('tile:0');
      await click('expand');
      await shot('automation');
      await click('expand');
      await page.mouse.move(798, 523);
      await page.mouse.down();
      await page.mouse.move(722, 407, { steps: 5 });
      await shot('drag');
      await page.mouse.move(798, 523);
      await page.mouse.up();
      await page.mouse.move(190, 523);
      await page.mouse.down();
      await page.mouse.move(330, 523, { steps: 5 });
      await page.mouse.up();
      await page.waitForFunction(
        () => document.querySelector('canvas').skadiStatus().automation.sortHand === false
      );
      assert.equal((await controls()).filter((c) => c.name.startsWith('tile:'))[3].name, 'tile:4');
      await shot('reordered');
      await click('auto:sortHand');
      await page.waitForFunction(
        () => document.querySelector('canvas').skadiStatus().automation.sortHand === true
      );
    }
    if (name === 'stickers') {
      await click('stickers');
      await wait('close');
      await shot('picker');
      assert.ok((await controls()).some((c) => c.name.startsWith('sticker:')));
      await click('close');
    }
    if (name === 'actions') {
      await wait('ron');
      await wait('pass');
      await wait('offer:1');
    }
    if (name === 'riichi') {
      assert.deepEqual(
        (await page.locator('canvas').evaluate((c) => c.skadiStatus())).legal,
        [4, 12]
      );
      await page.mouse.move(190, 517);
      await shot('waits');
    }
    if (name === 'multi-ron') {
      await click('winnerNext');
      await wait('winnerNext');
      await click('winnerNext');
      await wait('continue');
    }
    if (name === 'session') await wait('dismiss');
    if (name === 'ron') {
      await click('winnerNext');
      await wait('continue');
      await shot('settlement');
    }
    if (name === 'cut-in') {
      await page.waitForFunction(() => document.querySelector('canvas').skadiStatus().cut);
      await page.waitForTimeout(300);
      await shot('declaration');
    }
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.error((await page.locator('body').innerText()).slice(0, 200));
  await page.screenshot({ path: 'test-results/error.png' });
  throw e;
} finally {
  await browser.close();
  server.close();
}
