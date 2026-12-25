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

// Common's replay modules share the repository's CommonJS package scope.
const { parseTenhou6 } = createRequire(import.meta.url)(
  '../../Common/replay/parse.ts'
) as typeof import('../../Common/replay/parse');

test('replay export opens the whole game as strict Tenhou6 JSON', async ({ page }) => {
  const file = JSON.parse(
    readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
  );
  await page.route(
    new URL('/__export-replay__.json', process.env.SKADI_URL).href,
    async (route) => {
      const game = parseTenhou6(file);
      const source = {
        ...file,
        pantheon: game,
        debug: 'private metadata',
        rule: { ...file.rule, extra: true },
      };
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(source) });
    }
  );
  await page.goto(new URL('/replay?url=/__export-replay__.json', process.env.SKADI_URL).href);
  const ui = canvasUi(page);
  const button = ui.getByRole('button', { name: 'Tenhou6 JSON', exact: true });
  await expect(button).toBeEnabled({ timeout: 30_000 });
  await replayIdle(page);
  const bounds = await button.boundingBox();
  const rounds = await ui.getByRole('button', { name: 'Played rounds', exact: true }).boundingBox();
  expect(bounds.x + bounds.width).toBeLessThan(rounds.x);
  expect(bounds.y).toBe(rounds.y);
  for (const name of ['Settings', 'Exit replay']) {
    const neighbor = await ui.getByRole('button', { name, exact: true }).boundingBox();
    expect(bounds.y).toBeGreaterThan(neighbor.y + neighbor.height);
  }
  await ui.getByRole('button', { name: 'Next turn', exact: true }).click();
  await replayIdle(page);
  const opened = page.context().waitForEvent('page');
  await button.click();
  const popup = await opened;
  await popup.waitForLoadState('domcontentloaded');
  const exported = await popup.evaluate(async () => {
    const response = await fetch(location.href);
    return { type: response.headers.get('content-type'), file: await response.json() };
  });
  expect(exported.type).toBe('application/json');
  expect(await popup.evaluate(() => window.opener)).toBeNull();
  expect(Object.keys(exported.file).sort()).toEqual(['log', 'name', 'ref', 'rule', 'sc', 'ver']);
  expect(Object.keys(exported.file.rule).sort()).toEqual([
    'aka',
    'aka51',
    'aka52',
    'aka53',
    'disp',
  ]);
  expect(exported.file.name).toEqual(file.name);
  expect(exported.file.log).toHaveLength(file.log.length);
  expect(exported.file.log.every((round: unknown[]) => round.length === 17)).toBe(true);
  expect(exported.file.log.map((round: unknown[][]) => round[16][0])).toEqual(
    file.log.map((round: unknown[][]) => round[16][0])
  );
  await popup.close();
});
