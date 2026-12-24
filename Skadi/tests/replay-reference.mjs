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

// Feed every position of the shared replay fixtures to the Rust parity test.
// Use the same TypeScript decoder and frame calculation as the current client.
import { runnerImport } from '../../Skadi/node_modules/vite/dist/node/index.js';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const load = async (name) =>
  (await runnerImport(resolve('../Common/replay/' + name + '.ts'), { configFile: false })).module;
const { parseTenhou6 } = await load('parse');
const { replayFrame } = await load('model');
const { frameWaits } = (
  await runnerImport(resolve('./app/replay/tileWaits.ts'), { configFile: false })
).module;
const root = '../Common/replay/testdata/';
const cases = [];
let positions = 0;
for (const name of (await readdir(root)).filter((file) => file.endsWith('.json'))) {
  const game = parseTenhou6(JSON.parse(await readFile(root + name, 'utf8')));
  for (const round of game.rounds) {
    const frames = Array.from({ length: round.events.length + 1 }, (_, cursor) =>
      replayFrame(game, round, cursor)
    );
    positions += frames.length;
    cases.push({
      name,
      ids: game.players.map((p) => p.id),
      round,
      frames,
      waits: frames.map((f) => frameWaits(f).map((set) => [...set])),
    });
  }
}
await mkdir('test-results', { recursive: true });
await writeFile('test-results/replay.json', JSON.stringify(cases));
console.log('Comparing', positions, 'positions in', cases.length, 'rounds');
