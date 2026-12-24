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

import type {
  ActionEgressEndOfRoundConfirmation,
  Meld,
  PlayerSticker,
  SessionRatingChange,
} from '../gaming/types';

/** Portable replay data. Seats always refer to the initial East/South/West/North order. */
export type ReplayEvent =
  | { type: 'draw'; seat: number; tile: number; replacement?: boolean; indicators?: number[] }
  | { type: 'discard'; seat: number; tile: number; riichi?: boolean }
  | { type: 'meld'; seat: number; meld: Meld; indicators?: number[] }
  | {
      type: 'end';
      seats: number[];
      declaration: 'ron' | 'tsumo' | 'draw';
      canceledRiichi?: number[];
    };

export type ReplayRound = {
  index: number;
  honba: number;
  riichi: number;
  scores: number[];
  hands: number[][];
  indicators: number[];
  wall?: number[];
  deadWall?: number[];
  events: ReplayEvent[];
  stickers?: Array<{ cursor: number; sticker: PlayerSticker }>;
  result: ActionEgressEndOfRoundConfirmation;
};

export type ReplayGame = import('../gameAssistance').GameAssistance & {
  version: 1;
  pantheonPlayers?: boolean;
  id: string;
  players: Array<{
    id: number;
    name: string;
    characterId?: string;
    bondUnlocked?: boolean;
    onlineRating?: import('../tsclients/proto/frey.pb').OnlineRating;
  }>;
  redDora: boolean;
  tonpuusen: boolean;
  rounds: ReplayRound[];
  scores: number[];
  startedAt?: string;
  finishedAt?: string;
  ratingChanges?: SessionRatingChange[];
};

export type ReplayFrame = {
  hands: number[][];
  discards: number[][];
  /** Physical tiles discarded immediately after their draw, including replacement draws. */
  tsumogiri?: number[];
  melds: Meld[][];
  riichi: Array<number | undefined>;
  scores: number[];
  riichiSticks: number;
  indicators: number[];
  remaining: number;
  turn: number;
  drawn?: { seat: number; tile: number };
  lastDiscard?: { seat: number; tile: number };
  acting?: { seats: number[]; action: 'chi' | 'pon' | 'kan' | 'riichi' | 'ron' | 'tsumo' | 'draw' };
  obtained: number[][];
};

export function replayFrame(game: ReplayGame, round: ReplayRound, cursor: number): ReplayFrame {
  const frame: ReplayFrame = {
    hands: round.hands.map((hand) => [...hand]),
    discards: [[], [], [], []],
    tsumogiri: [],
    melds: [[], [], [], []],
    riichi: [undefined, undefined, undefined, undefined],
    scores: [...round.scores],
    riichiSticks: round.riichi,
    indicators: [...round.indicators],
    remaining: 70,
    turn: round.index % 4,
    obtained: round.hands.map((hand) => [...hand]),
  };
  for (const event of round.events.slice(0, cursor)) {
    frame.acting = undefined;
    if (event.type === 'end') {
      for (const seat of event.canceledRiichi ?? []) {
        frame.scores[seat] += 1000;
        frame.riichiSticks--;
        frame.riichi[seat] = undefined;
      }
      frame.acting = { seats: event.seats, action: event.declaration };
      continue;
    }
    const seat = event.seat;
    frame.turn = seat;
    if (event.type === 'draw') {
      frame.hands[seat].push(event.tile);
      frame.obtained[seat].push(event.tile);
      frame.drawn = { seat, tile: event.tile };
      frame.remaining--;
      if (event.indicators) frame.indicators = event.indicators;
    } else if (event.type === 'discard') {
      if (frame.drawn?.seat === seat && frame.drawn.tile === event.tile)
        frame.tsumogiri!.push(event.tile);
      removeTile(frame.hands[seat], event.tile);
      frame.discards[seat].push(event.tile);
      frame.lastDiscard = { seat, tile: event.tile };
      frame.drawn = undefined;
      if (event.riichi) {
        frame.riichi[seat] = frame.discards[seat].length - 1;
        frame.scores[seat] -= 1000;
        frame.riichiSticks++;
        frame.acting = { seats: [seat], action: 'riichi' };
      }
    } else {
      const meld = event.meld;
      const consumed = meld.type === 'shominkan' ? [meld.upgradeTileId] : meld.tileIds;
      for (const tile of consumed)
        if (meld.type === 'ankan' || meld.type === 'shominkan' || tile !== meld.takenId)
          removeTile(frame.hands[seat], tile);
      if (meld.type !== 'ankan' && meld.type !== 'shominkan') {
        const from = game.players.findIndex((player) => player.id === meld.takenFrom);
        if (from >= 0) removeTile(frame.discards[from], meld.takenId);
      }
      if (meld.type === 'shominkan')
        frame.melds[seat] = frame.melds[seat].filter(
          (previous) => previous.type !== 'pon' || previous.takenId !== meld.takenId
        );
      frame.melds[seat].push(meld);
      frame.drawn = undefined;
      frame.acting = {
        seats: [seat],
        action: meld.type === 'chi' || meld.type === 'pon' ? meld.type : 'kan',
      };
      if (event.indicators) frame.indicators = event.indicators;
    }
  }
  return frame;
}

export function removeTile(tiles: number[], tile: number) {
  const index = tiles.indexOf(tile);
  if (index < 0) throw new Error('Replay tile is not in the expected hand');
  tiles.splice(index, 1);
}

export const replayIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
