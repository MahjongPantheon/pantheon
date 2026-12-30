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

import { eventAssistance } from '../../../../Common/gameAssistance';
import type { ReplayGame, ReplayRound } from '../../../../Common/replay/model';
import type { CurrentState } from '../../worker/CurrentState';
import { guestName, guestCharacter, isGuestId } from '../../../../Common/guests';
import { practiceBotName, isPracticeBotId, type PoolBotProfile } from '../../../../Common/botPool';

/** Observes authoritative engine actions once, before player-specific projections are made. */
export class ReplayRecorder {
  private readonly rounds: ReplayRound[] = [];
  private wall?: number[];
  private deadWall?: number[];
  constructor(
    private readonly players: number[],
    private readonly poolBots?: PoolBotProfile[]
  ) {}

  action(action: Action, state: CurrentState, indicators: number[]) {
    const seat = (id: number) => this.players.indexOf(id);
    if (action.type === 'wallReady') {
      this.wall = [...action.wall];
      this.deadWall = [...action.deadWall];
    } else if (action.type === 'handsReady') {
      const dealer = state.currentRound % 4;
      const hands = this.players.map((id) => [...action.hands[id]]);
      const tile = hands[dealer].pop()!;
      this.rounds.push({
        index: state.currentRound,
        honba: state.honbaCount,
        riichi: state.riichiCount,
        scores: this.players.map((id) => state.scores[id]),
        hands,
        indicators: [...indicators],
        wall: this.wall,
        deadWall: this.deadWall,
        events: [{ type: 'draw', seat: dealer, tile }],
        result: undefined!,
      });
    } else {
      const round = this.rounds.at(-1);
      if (!round) return;
      if (action.type === 'tileTaken' || action.type === 'replacementTileTaken')
        round.events.push({
          type: 'draw',
          seat: seat(action.player),
          tile: action.type === 'tileTaken' ? action.tile : action.replacementTile,
          replacement: action.type === 'replacementTileTaken',
          indicators: [...indicators],
        });
      else if (action.type === 'tileDiscarded')
        round.events.push({
          type: 'discard',
          seat: seat(action.player),
          tile: action.tile,
          riichi: action.riichi,
          indicators: [...indicators],
        });
      else if (action.type === 'meldDeclared')
        round.events.push({
          type: 'meld',
          seat: seat(action.player),
          meld: structuredClone(action.meld),
          indicators: [...indicators],
        });
      else if (action.type === 'ronDeclared')
        round.events.push({
          type: 'end',
          seats: action.outcome.wins.map((win) => seat(win.winnerId)),
          declaration: 'ron',
        });
      else if (action.type === 'tsumoDeclared')
        round.events.push({
          type: 'end',
          seats: [seat(action.outcome.winnerId)],
          declaration: 'tsumo',
        });
      else if (action.type === 'drawDeclared' || action.type === 'abortDeclared')
        round.events.push({ type: 'end', seats: [], declaration: 'draw' });
    }
  }

  sticker(sticker: import('../../../../Common/stickers').PlayerSticker) {
    const round = this.rounds.at(-1);
    if (round) (round.stickers ??= []).push({ cursor: round.events.length, sticker });
  }

  result(result: ActionEgressEndOfRoundConfirmation) {
    const round = this.rounds.at(-1);
    if (round && !round.result) round.result = structuredClone(result);
  }

  complete(matchId: string, state: CurrentState, startedAt: string): ReplayGame {
    if (!this.rounds.length || this.rounds.some((round) => !round.result))
      throw new Error('Cannot save an incomplete replay');
    return structuredClone({
      version: 1,
      pantheonPlayers: true,
      id: matchId,
      players: this.players.map((id) => ({
        id,
        name: isGuestId(id) ? guestName : (practiceBotName(id) ?? `Player ${id}`),
        ...(isGuestId(id) ? { characterId: guestCharacter } : {}),
        ...(isPracticeBotId(id) ? { characterId: 'charbot' } : {}),
        ...(() => {
          const bot = this.poolBots?.find((profile) => profile.id === id);
          return bot
            ? {
                name: bot.name,
                characterId: bot.characterId,
                bondUnlocked: bot.characterId.endsWith('_bond'),
                onlineRating: { personId: bot.id, rank: bot.rank, rating: bot.rating },
              }
            : {};
        })(),
      })),
      ...eventAssistance(state.ruleset),
      redDora: state.ruleset.akadora,
      tonpuusen: state.ruleset.tonpuusen,
      rounds: this.rounds,
      scores: this.players.map((id) => state.scores[id]),
      startedAt,
      finishedAt: new Date().toISOString(),
    });
  }
}
