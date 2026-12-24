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

import { BasicBotWorker } from './BasicBotWorker';

describe('BasicBotWorker', () => {
  it('only discards the exact drawn tile even when declarations are offered', () => {
    const bot = new BasicBotWorker(-1);
    const action: ActionEgressTileTaken = {
      type: 'egress_tileTaken',
      player: -1,
      status: {
        firstTake: false,
        takenTile: 0,
        canAnkan: true,
        canTsumo: true,
        canShominkan: true,
        canRiichi: true,
        canAbort: true,
      },
    };
    expect(bot.react(action)).toBeUndefined();
    bot.connect();
    expect(bot.react(action)).toEqual({ type: 'discardTile', player: -1, tile: 0, riichi: false });
    expect(bot.react({ ...action, player: -2 })).toBeUndefined();
    expect(bot.react({ type: 'egress_tileTakenByOther', player: -2 })).toBeUndefined();
    bot.disconnect();
    expect(bot.react(action)).toBeUndefined();
  });

  it('passes opponents discards, including winning and meld opportunities', () => {
    const bot = new BasicBotWorker(-1);
    bot.connect();
    const action: ActionEgressTileDiscarded = {
      type: 'egress_tileDiscarded',
      player: 1,
      status: {
        discardedTile: 3,
        isRiichi: false,
        isFuriten: false,
        canRon: true,
        canKan: true,
        canPon: [[1, 2, 3]],
        canChi: [[1, 2, 3]],
      },
    };
    expect(bot.react(action)).toEqual({ type: 'pass', player: -1 });
    expect(bot.react({ ...action, player: -1 })).toBeUndefined();
  });
});
