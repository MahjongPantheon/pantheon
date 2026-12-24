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

import { vi } from 'vitest';
import { Yaku } from 'riichi-rs-node';
import { GameStateManager } from '../GameStateManager';
import { RoundStateManager } from '../../RoundStateManager/RoundStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';

function prepare(hand: string, kind: 'ankan' | 'shominkan', furiten = false) {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  const used = new Set<number>();
  const allocate = (notation: string) =>
    notationToId(notation).map((id) => {
      const base = Math.floor(id / 4) * 4;
      let tile = base;
      while (used.has(tile)) tile++;
      if (tile >= base + 4) throw new Error('Fixture uses more than four copies');
      used.add(tile);
      return tile;
    });
  const kan = allocate('1111m');
  state.roundState.hands = {
    1: [...kan, ...allocate('234p567s1234z')],
    2: allocate(hand),
    3: allocate('246m246p246s1234z'),
    4: allocate('258m258p258s999p8s'),
  };
  state.roundState.melds = { 1: [], 2: [], 3: [], 4: [] };
  const wall = Array.from({ length: 136 }, (_, id) => id).filter((id) => !used.has(id));
  state.roundState.deadWall = wall.splice(-14);
  state.roundState.wall = wall;
  if (kind === 'shominkan') {
    state.roundState.melds[1] = [
      {
        type: 'pon',
        tileIds: kan.slice(0, 3),
        takenId: kan[0],
        takenFrom: 4,
      },
    ];
    state.roundState.hands[1] = state.roundState.hands[1].filter(
      (id) => !kan.slice(0, 3).includes(id)
    );
  }
  const emitted: Array<{ player: number; action: EgressAction }> = [];
  const engine = new GameStateManager('kan-robbery', state, (player, _game, action) => {
    emitted.push({ player, action });
  });
  const round = new RoundStateManager(state);
  engine.roundState = round;
  round.onAction((action) => engine._processRoundAction(action));
  const ankan = vi.spyOn(engine, 'requestPlayersReactionAnkanDeclared');
  const shominkan = vi.spyOn(engine, 'requestPlayersReactionShominkanDeclared');
  if (furiten) round.passRon(2);
  const replacement = state.roundState.deadWall[0];
  const declare = () =>
    kind === 'ankan' ? round.declareAnkan(kan) : round.declareShominkan(kan[3]);
  return { engine, round, emitted, ankan, shominkan, replacement, declare };
}

it.each([
  ['ordinary hand', '23m345s777p234p44z', false],
  ['riichi hand', '23m345s777p234p44z', true],
  ['Daisangen', '23m555666777z44p', false],
])('does not offer Ron on a closed kan to %s', (_name, hand, riichi) => {
  const game = prepare(hand, 'ankan');
  if (riichi) game.round.state.roundState.riichi[2] = 0;
  game.declare();
  // These hands can rob an added kan, but cannot rob this concealed kan.
  expect(game.round.checkCanDeclareRon(2, true)).toBe(true);
  expect(game.ankan).not.toHaveBeenCalled();
  expect(game.emitted.some(({ action }) => action.type === 'egress_ankanDeclared')).toBe(false);
  expect(game.round.getHand(1)).toContain(game.replacement);
  expect(game.round.checkFuriten(2)).toBe(false);
  expect(game.engine.state.scores[2]).toBe(25000);
  expect(() => game.round.declareRon([2], true, true)).toThrow(
    'Ron can not be declared for ankan without kokushimusou yaku'
  );
});

it('offers and settles Kokushi Musou on a closed kan before the replacement draw', () => {
  const game = prepare('9m19p19s11234567z', 'ankan');
  const wallLength = game.round.state.roundState.wall.length;
  game.declare();
  expect(game.ankan).toHaveBeenCalledTimes(1);
  const [players, status] = game.ankan.mock.calls[0];
  expect(players).toEqual([2]);
  expect(status.canRon).toEqual([false, true, false, false]);
  expect(game.round.getHand(1)).not.toContain(game.replacement);
  game.engine.onAnkanDeclaredReactionReceived(status, { type: 'declareRon', players: [2] });
  expect(game.round.state.roundState.wall).toHaveLength(wallLength);
  expect(game.engine.state.scores[1]).toBe(-7000);
  expect(game.engine.state.scores[2]).toBe(57000);
  const result = game.emitted.find(({ action }) => action.type === 'egress_endOfRoundConfirmation')!
    .action as ActionEgressEndOfRoundConfirmation;
  expect(result.status.type).toBe('ron');
  if (result.status.type === 'ron') expect(result.status.wins[0].yaku[Yaku.Kokushimusou]).toBe(13);
});

it('does not offer a closed-kan Kokushi Ron while furiten', () => {
  const game = prepare('9m19p19s11234567z', 'ankan', true);
  game.declare();
  expect(game.ankan).not.toHaveBeenCalled();
  expect(game.round.getHand(1)).toContain(game.replacement);
  expect(game.round.checkFuriten(2)).toBe(true);
});

it('still offers an ordinary Chankan Ron on an added kan', () => {
  const game = prepare('23m345s777p234p44z', 'shominkan');
  game.declare();
  expect(game.shominkan).toHaveBeenCalledTimes(1);
  const [players, status] = game.shominkan.mock.calls[0];
  expect(players).toEqual([2]);
  expect(status.canRon).toEqual([false, true, false, false]);
  expect(game.round.getHand(1)).not.toContain(game.replacement);
});
