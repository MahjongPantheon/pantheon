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

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { replayIdle } from './utils/skadi-replay';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import {
  GetOnlineRatingsPayload,
  GetOnlineRatingsResponse,
} from '../../Common/tsclients/proto/frey.pb';

const { parseTenhou6 } = createRequire(import.meta.url)(
  '../../Common/replay/parse.ts'
) as typeof import('../../Common/replay/parse');

test.use({ addonEnabled: false, viewport: { width: 1280, height: 768 } });
withScreenshotsOnTestFail();

for (const kind of ['recorded', 'settlement', 'legacy', 'unavailable', 'external'] as const) {
  // Case: ../testcases/skadi-114-replay-ranks.md
  test(`SKADI-114: ${kind} replay uses recorded ranks before current ranks`, async ({
    page,
    context,
  }, info) => {
    test.setTimeout(60_000);
    const language = kind === 'legacy' ? 'ru' : 'en';
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const file = JSON.parse(
      readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
    );
    file.log = file.log.slice(0, 3);
    const game = parseTenhou6(file);
    game.pantheonPlayers = kind !== 'external';
    const ranks = ['ROOKIE', 'EXPERT', 'ADVANCED', 'MASTER'] as const;
    game.players.forEach((player, index) => {
      player.name = `Replay player ${index + 1}`;
      if (kind === 'recorded' || (kind !== 'external' && index === 0))
        player.onlineRating = { personId: player.id, rank: ranks[index], rating: 123.5 + index };
    });
    if (kind === 'settlement')
      game.ratingChanges = game.players.map((player, index) => ({
        personId: player.id,
        before: 123.5 + index,
        after: 2000,
        rankBefore: index === 0 ? 'MASTER' : ranks[index],
        rankAfter: 'GRANDMASTER',
        place: index + 1,
      }));
    await page.route(new URL('/__replay-ranks__.json', process.env.SKADI_URL).href, (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ ...file, pantheon: game }),
      })
    );
    const lookups: number[][] = [];
    await page.route('**/common.Mimir/GetGamingRatings', async (route) => {
      lookups.push(
        GetOnlineRatingsPayload.decode(new Uint8Array(route.request().postDataBuffer()!)).personIds
      );
      if (kind === 'unavailable') {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'unavailable', msg: 'Ranks unavailable' }),
        });
        return;
      }
      await route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(
          GetOnlineRatingsResponse.encode({
            ratings: [
              { personId: 4, rank: 'MASTER', rating: 1500 },
              { personId: 3, rank: 'ADVANCED', rating: 500 },
              { personId: 2, rank: 'EXPERT', rating: 1000 },
              { personId: 1, rank: 'GRANDMASTER', rating: 2000 },
            ],
          })
        ),
      });
    });
    await page.goto(new URL('/replay?url=/__replay-ranks__.json', process.env.SKADI_URL).href);
    const ui = canvasUi(page);
    await expect(
      ui.getByRole('button', {
        name: language === 'ru' ? 'Сыгранные раздачи' : 'Played rounds',
        exact: true,
      })
    ).toBeEnabled({ timeout: 30_000 });
    await replayIdle(page);
    await page.evaluate(() => {
      const replay = (window as any).__skadiReplay;
      replay.seek(0, replay.state().game.rounds[0].events.length);
    });
    await replayIdle(page);
    const next = ui.getByRole('button', {
      name: language === 'ru' ? 'Следующий ход' : 'Next turn',
      exact: true,
    });
    await next.click();
    await expect
      .poll(() => page.evaluate(() => (window as any).__skadiReplay.state().phase))
      .toBe('roundResults');
    // The first page is the winning hand; the next page contains player ranks.
    await next.click();
    const expected =
      kind === 'legacy'
        ? ['Начинающий', 'Эксперт', 'Продвинутый', 'Мастер']
        : kind === 'recorded' || kind === 'settlement'
          ? ['Rookie', 'Expert', 'Advanced', 'Master']
          : kind === 'external'
            ? ['Novice', 'Novice', 'Novice', 'Novice']
            : ['Rookie', 'Novice', 'Novice', 'Novice'];
    await expect
      .poll(async () => {
        const controls = await ui.all();
        return game.players.map(
          (player) =>
            controls.find((control) => control.name === `round-result-rank-${player.id}`)?.text
        );
      })
      .toEqual(expected);
    expect(lookups).toEqual(kind === 'legacy' || kind === 'unavailable' ? [[2, 3, 4]] : []);
    await page.screenshot({ path: info.outputPath(`replay-ranks-${kind}.png`) });
  });
}
