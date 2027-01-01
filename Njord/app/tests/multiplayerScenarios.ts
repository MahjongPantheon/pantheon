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

import { CurrentState, makeNewState } from '../worker/CurrentState';
import { RoundStateManager } from '../worker/RoundStateManager/RoundStateManager';
import { notationToId } from '../util/notationToId';

export type Scenario =
  | 'chi'
  | 'pon'
  | 'pon-no-yaku'
  | 'furiten-no-yaku'
  | 'chi-no-yaku'
  | 'daiminkan-no-yaku'
  | 'ankan-no-yaku'
  | 'shominkan-no-yaku'
  | 'daiminkan'
  | 'ankan'
  | 'shominkan'
  | 'riichi'
  | 'waits'
  | 'ron'
  | 'ron-cheap'
  | 'ron-big'
  | 'ron-priority'
  | 'ron-multiple'
  | 'pon-priority'
  | 'kan-priority'
  | 'pon-ron-chi'
  | 'ron-kan'
  | 'tsumo'
  | 'abortive-draw'
  | 'four-winds'
  | 'draw';

/** Valid physical walls/hands with arranged deals and draws; rules and reactions stay real. */
export function makeScenario(name: Scenario, game: CurrentState) {
  const state = makeNewState(game.players, game.ruleset);
  state.scores = { ...game.scores };
  const used = new Set<number>();
  const allocate = (notation: string) =>
    notationToId(notation).map((id) => {
      let physical = Math.floor(id / 4) * 4;
      while (used.has(physical)) physical++;
      if (Math.floor(physical / 4) !== Math.floor(id / 4))
        throw new Error('Impossible fixture hand');
      used.add(physical);
      return physical;
    });
  let first = '147m147p147s1234z1m';
  let second = '258m258p258s1234z';
  if (name === 'chi') {
    first = '147m147p147s1234z4m';
    second = '2356m258p258s123z';
  }
  if (name === 'pon') {
    first = '147m147p147s1234z5z';
    second = '258m258p258s1255z';
  }
  if (name === 'pon-no-yaku') {
    first = '147m147p147s1234z4z';
    second = '123m456p789s2244z';
  }
  if (name === 'chi-no-yaku') {
    first = '147m147p147s1234z3m';
    second = '12m456p789s22444z';
  }
  if (name === 'daiminkan-no-yaku') {
    first = '147m147p147s123z1m4z';
    second = '123m456p789s2444z';
  }
  if (name === 'ankan-no-yaku' || name === 'shominkan-no-yaku') {
    const tileIds = allocate(name === 'ankan-no-yaku' ? '123m' : '444z');
    state.roundState.melds[game.players[0]] = [
      {
        type: name === 'ankan-no-yaku' ? 'chi' : 'pon',
        tileIds,
        takenId: tileIds[0],
        takenFrom: game.players[3],
      },
    ];
    first = name === 'ankan-no-yaku' ? '456p789s24444z' : '123m456p789s24z';
    second = '258m258p258s1235z';
  }
  if (name === 'daiminkan') {
    first = '147m147p147s1234z5z';
    second = '258m258p258s1555z';
  }
  if (name === 'ankan') first = '1111m234p567s1234z';
  if (name === 'riichi') first = '123456m123p123s12z';
  if (name === 'waits') first = '234567p23456789s';
  if (name === 'tsumo') first = '123456m123p123s11z';
  if (name === 'abortive-draw') first = '19m19p19s1234567z1m';
  if (name === 'four-winds') first = '147m147p147s1235z4z';
  if (name === 'ron' || name === 'ron-cheap' || name === 'ron-big') {
    first = '147m147p147s1234z1m';
    second =
      name === 'ron-big'
        ? '2345678999m555z'
        : name === 'ron-cheap'
          ? '123m456p789s555z1m'
          : '123m123p789s555z1m';
  }
  const callPriority = [
    'ron-priority',
    'ron-multiple',
    'pon-priority',
    'kan-priority',
    'pon-ron-chi',
    'ron-kan',
  ].includes(name);
  if (callPriority) {
    first = '157m147p147s1234z4m';
    second = '2356m258p258s123z';
    if (name === 'pon-ron-chi') second = '23m123p789s555z11z';
  }
  if (name === 'shominkan') {
    first = '123m456p789s15z';
    const ids = allocate('555z');
    const takenId = ids[2];
    state.roundState.melds[game.players[0]] = [
      { type: 'pon', tileIds: ids, takenId, takenFrom: game.players[3] },
    ];
  }
  state.roundState.hands[game.players[0]] = allocate(first);
  state.roundState.hands[game.players[1]] = allocate(second);
  if (name === 'four-winds') {
    state.roundState.hands[game.players[2]] = allocate('369m369p369s1234z');
    state.roundState.hands[game.players[3]] = allocate('258m147p369s1234z');
  }
  const draws: number[] = [];
  if (name === 'furiten-no-yaku') {
    // West cannot Ron East's 1m. South then discards 4m, the Tanyao side of the wait.
    const tileIds = allocate('666s');
    state.roundState.melds[game.players[2]] = [
      { type: 'pon', tileIds, takenId: tileIds[0], takenFrom: game.players[3] },
    ];
    state.roundState.hands[game.players[2]] = allocate('23m456p345s88p');
    draws.push(...allocate('44m'));
  }
  // Complete a shape with no ordinary yaku; only the real replacement draw
  // supplies Rinshan. Wait previews must still report zero Ron han.
  const replacement = ['daiminkan-no-yaku', 'ankan-no-yaku', 'shominkan-no-yaku'].includes(name)
    ? allocate('2z')[0]
    : undefined;
  if (callPriority) {
    state.roundState.hands[game.players[2]] = allocate(
      name === 'ron-multiple'
        ? '44m123p789s666z11z'
        : name === 'kan-priority' || name === 'ron-kan'
          ? '444m147p147s1234z'
          : '44m147p147s12345z'
    );
    if (name.startsWith('ron-'))
      state.roundState.hands[game.players[3]] = allocate(
        name === 'ron-kan' ? '23m123p789s555z66p' : '123p789s555z1234m'
      );
  }
  for (const player of game.players.slice(2)) {
    if (state.roundState.hands[player]?.length) continue;
    const hand: number[] = [];
    for (let type = 0; hand.length < 13; type = (type + 5) % 34) {
      const id = Array.from({ length: 4 }, (_, copy) => type * 4 + copy).find(
        (candidate) => !used.has(candidate)
      );
      if (id !== undefined) {
        used.add(id);
        hand.push(id);
      }
    }
    state.roundState.hands[player] = hand;
  }
  const rest = Array.from({ length: 136 }, (_, id) => id).filter((id) => !used.has(id));
  if (name === 'draw') {
    for (const [index, player] of game.players.entries())
      state.roundState.discards[player] = rest.splice(0, index === 0 ? 21 : 14);
  }
  state.roundState.deadWall =
    replacement === undefined ? rest.splice(-14) : [replacement, ...rest.splice(-13)];
  state.roundState.wall = [...draws, ...rest];
  game.roundState = state.roundState;
  return new RoundStateManager(state);
}
