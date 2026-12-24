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

import { Yaku } from 'riichi-rs-node';
import { RoundStateManager } from '../RoundStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';

type Case = { suit: 'm' | 'p' | 's'; meldType: Meld['type']; outcome: 'ron' | 'tsumo' };
const cases: Case[] = ['m', 'p', 's'].flatMap((suit) =>
  ['chi', 'pon', 'daiminkan', 'shominkan', 'ankan'].flatMap((meldType) =>
    ['ron', 'tsumo'].map((outcome) => ({ suit, meldType, outcome }) as Case)
  )
);

it.each(cases)(
  'scores a bot’s $suit flush with $meldType on $outcome',
  ({ suit, meldType, outcome }) => {
    const state = makeNewState([1, -1, -2, -3], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    const kan = meldType === 'ankan' || meldType === 'daiminkan' || meldType === 'shominkan';
    // No tanyao, ittsu, red fives or other yaku in the open hand. Allocate every
    // physical tile together so the called set and concealed tiles cannot overlap.
    const open = meldType === 'chi' ? '123' : kan ? '1111' : '111';
    const closed = meldType === 'chi' ? '34567899922' : '23445678955';
    const tiles = notationToId(open + closed + suit);
    const tileIds = tiles.slice(0, open.length);
    const hand = tiles.slice(open.length);
    const winningTile = hand.at(-1)!;
    const meld: Meld =
      meldType === 'ankan'
        ? { type: meldType, tileIds }
        : meldType === 'shominkan'
          ? {
              type: meldType,
              tileIds,
              takenId: tileIds[0],
              takenFrom: -2,
              upgradeTileId: tileIds[3],
            }
          : { type: meldType, tileIds, takenId: tileIds[0], takenFrom: -2 };
    state.roundState.melds[-1] = [meld];
    state.roundState.hands[-1] = outcome === 'tsumo' ? hand : hand.slice(0, -1);
    state.roundState.currentMovePlayerIndex = outcome === 'tsumo' ? 1 : 2;
    state.roundState.discards = { [-1]: [124], [-2]: outcome === 'ron' ? [winningTile] : [125] };
    // Honor indicators cannot provide dora to a single-suit hand; leave tiles in
    // the live wall so neither Haitei nor Houtei can add a han.
    state.roundState.deadWall = Array.from({ length: 14 }, (_, index) => 108 + index);
    state.roundState.wall = [126, 127];
    state.roundState.kanCount = kan ? 1 : 0;
    let result: Ron | Tsumo | undefined;
    manager.onAction((action) => {
      if (action.type === 'ronDeclared' || action.type === 'tsumoDeclared') result = action.outcome;
    });
    if (outcome === 'ron') manager.declareRon([-1]);
    else manager.declareTsumo();
    expect(result).toBeDefined();
    const win = result!.type === 'ron' ? result!.wins[0] : result!;
    const concealed = meldType === 'ankan';
    const tsumo = concealed && outcome === 'tsumo';
    expect(win.yaku).toEqual({
      [Yaku.Chinitsu]: concealed ? 6 : 5,
      ...(tsumo ? { [Yaku.Menzentsumo]: 1 } : {}),
    });
    expect(win.han).toBe(concealed ? (tsumo ? 7 : 6) : 5);
    expect(win.points.reduce((total, payment) => total + payment.amount, 0)).toBe(
      concealed ? 12000 : 8000
    );
    if (!concealed)
      expect(win.points).toEqual(
        outcome === 'ron'
          ? [{ from: -2, to: -1, amount: 8000 }]
          : [
              { from: 1, to: -1, amount: 4000 },
              { from: -2, to: -1, amount: 2000 },
              { from: -3, to: -1, amount: 2000 },
            ]
      );
  }
);
