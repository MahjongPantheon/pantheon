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

import type { PlayerSticker } from '../../../../Common/stickers';
import type { CurrentState } from '../CurrentState';

export type BotSticker = Pick<PlayerSticker, 'player' | 'stickerId'>;

const idle = [
  'charbot.main-memes.confused-nick-young', // N03
  'charbot.basic.processing', // B15
  'charbot.personality.calculating-options', // P02
];
const cheapDealIn = [
  'charbot.personality.human-unpredictability', // P14
  'charbot.main-memes.arthur-fist', // N07
];
const expensiveDealIn = [
  'charbot.main-memes.crying-cat-thumbs-up', // N06
  'charbot.main-memes.shocked-black-guy', // N05
  'charbot.personality.low-reserves', // P08
];
const wonByRon = [
  'charbot.basic.kiss', // B05
  'charbot.personality.recalibrating', // P06
];

/** Cosmetic reactions observe engine actions without affecting bot decisions or clocks. */
export class BotStickers {
  private readonly bots: Set<number>;
  private readonly nextDeal: BotSticker[] = [];

  constructor(
    bots: number[],
    private readonly random: () => number = Math.random
  ) {
    this.bots = new Set(bots);
  }

  onAction(action: Action, state: CurrentState): BotSticker[] {
    if (action.type === 'handsReady') {
      const queued = this.nextDeal.splice(0);
      return [...queued, ...this.turn(state.players[state.currentRound % 4], state)];
    }
    if (
      action.type === 'tileTaken' ||
      (action.type === 'meldDeclared' && ['chi', 'pon', 'daiminkan'].includes(action.meld.type))
    )
      return this.turn(action.player, state);
    if (action.type !== 'ronDeclared') return [];

    const result = action.outcome;
    if (this.bots.has(result.loserId)) {
      // Hand payments exclude honba and the riichi pot. With multiple Ron,
      // classify the largest hand, rather than adding unrelated hands together.
      const value = Math.max(
        ...result.wins.map((win) =>
          win.points.reduce((total, payment) => total + payment.amount, 0)
        )
      );
      if (value < 4000) this.nextDeal.push(...this.choose(result.loserId, 0.01, cheapDealIn));
      else if (value >= 8000) return this.choose(result.loserId, 0.01, expensiveDealIn);
      return [];
    }
    return result.wins.flatMap((win) =>
      this.bots.has(win.winnerId) ? this.choose(win.winnerId, 0.01, wonByRon) : []
    );
  }

  private turn(player: number, state: CurrentState): BotSticker[] {
    if (!this.bots.has(player) || state.roundState.riichi[player] !== undefined) return [];
    return this.choose(player, 0.005, idle);
  }

  private choose(player: number, probability: number, stickers: string[]): BotSticker[] {
    if (this.random() >= probability) return [];
    return [{ player, stickerId: stickers[Math.floor(this.random() * stickers.length)] }];
  }
}
