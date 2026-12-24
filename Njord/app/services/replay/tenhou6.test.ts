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
import { fileURLToPath } from 'node:url';
import { parseTenhou6 } from '../../../../Common/replay/parse';
import { encodeTenhou6, tenhou6Only } from '../../../../Common/replay/encode';
import { replayFrame } from '../../../../Common/replay/model';

it.each(['usual', 'west', 'doubleron_and_riichi', 'pao_tsumo', 'four_kan_draw'])(
  'recovers physical tile ownership and preserves all settlements when round-tripping %s',
  (name) => {
    const source = JSON.parse(
      readFileSync(
        fileURLToPath(new URL(`../../../../Common/replay/testdata/${name}.json`, import.meta.url)),
        'utf8'
      )
    );
    const game = parseTenhou6(source);
    game.rounds.forEach((round, index) => {
      const scores = game.players.map((player) => round.result.settlement.scores[player.id].after);
      if (index + 1 < game.rounds.length) expect(scores).toEqual(game.rounds[index + 1].scores);
      else if (source.sc)
        expect(scores).toEqual(source.sc.filter((_: number, item: number) => item % 2 === 0));
    });
    for (const round of game.rounds) {
      for (let cursor = 0; cursor <= round.events.length; cursor++) {
        const frame = replayFrame(game, round, cursor);
        const owned = [
          ...frame.hands.flat(),
          ...frame.discards.flat(),
          ...frame.melds.flatMap((melds) => melds.flatMap((meld) => meld.tileIds)),
        ];
        expect(
          new Set(owned).size,
          `${name} round ${round.index}/${round.honba} step ${cursor}`
        ).toBe(owned.length);
      }
    }
    game.doraHighlights = false;
    game.waitPopups = true;
    const exported = encodeTenhou6(game);
    expect(parseTenhou6(exported)).toMatchObject({ doraHighlights: false, waitPopups: true });
    const compatible = tenhou6Only({ ...exported, extra: true } as typeof exported);
    expect(Object.keys(compatible).sort()).toEqual(['log', 'name', 'ref', 'rule', 'sc', 'ver']);
    expect(exported.pantheon).toBe(game);
    const restored = parseTenhou6(compatible);
    expect(restored.scores).toEqual(game.scores);
    expect(restored.rounds.map((round) => round.result.settlement)).toEqual(
      game.rounds.map((round) => round.result.settlement)
    );
    expect(restored.rounds.map((round) => round.events.map((event) => event.type))).toEqual(
      game.rounds.map((round) => round.events.map((event) => event.type))
    );
  }
);

it('rejects unsupported files and invalid physical tile ownership', () => {
  expect(() => parseTenhou6({ name: ['A', 'B', 'C'], log: [] })).toThrow('four-player');
  expect(() => parseTenhou6({ name: ['A', 'B', 'C', 'D'], log: [[]] })).toThrow('round');
});
