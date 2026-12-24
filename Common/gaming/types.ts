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

/** Portable played-game data shared by the public statistics backend and optional clients. */
export type SessionOnlineRank =
  | 'NOVICE'
  | 'ROOKIE'
  | 'ADVANCED'
  | 'EXPERT'
  | 'MASTER'
  | 'GRANDMASTER';

export type SessionRatingChange = {
  personId: number;
  before: number;
  after: number;
  rankBefore: SessionOnlineRank;
  rankAfter: SessionOnlineRank;
  place: number;
  coinsBefore?: number | null;
  coinsAfter?: number | null;
};

export type TileWait = { tileType: number; han: number; yakuman?: number };

export type Meld = MeldChi | MeldPon | MeldAnkan | MeldDaiminkan | MeldShominkan;

export type MeldChi = {
  type: 'chi';
  tileIds: number[]; // including taken one
  takenId: number;
  takenFrom: number; // player id
};

export type MeldPon = {
  type: 'pon';
  tileIds: number[]; // including taken one
  takenId: number;
  takenFrom: number; // player id
};

export type MeldAnkan = {
  type: 'ankan';
  tileIds: number[];
};

export type MeldDaiminkan = {
  type: 'daiminkan';
  tileIds: number[];
  takenId: number;
  takenFrom: number; // player id
};

export type MeldShominkan = {
  type: 'shominkan';
  tileIds: number[];
  takenId: number;
  takenFrom: number;
  upgradeTileId: number; // which tile was used to upgrade pon to shominkan
};

export type RonItem = {
  winnerId: number;
  yaku: Record<string, number>; // riichi-rs Yaku ID -> han (13 per yakuman; total han is then 0)
  han: number;
  fu: number;
  points: Array<{
    from: number;
    to: number;
    amount: number;
  }>;
};

export type Ron = {
  type: 'ron';
  roundIndex: number;
  honbaCount: number;
  loserId: number;
  riichi: number[];
  wins: RonItem[];
};

export type Tsumo = {
  type: 'tsumo';
  winnerId: number;
  yaku: Record<string, number>; // riichi-rs Yaku ID -> han (13 per yakuman; total han is then 0)
  roundIndex: number;
  honbaCount: number;
  han: number;
  fu: number;
  riichi: number[];
  points: Array<{
    from: number;
    to: number;
    amount: number;
  }>;
};

export type Draw = {
  type: 'draw';
  tenpaiIds: number[];
  roundIndex: number;
  honbaCount: number;
  riichi: number[];
  points: Array<{
    from: number;
    to: number;
    amount: number;
  }>;
};

export type AbortiveDraw = {
  type: 'abortiveDraw';
  roundIndex: number;
  honbaCount: number;
  riichi: number[];
  player?: number; // for kyushukyuhai initiator
};

export type RoundHandReveal = {
  hand: number[];
  winningTile?: number;
  drawnTile?: number;
  /** Public structural waits for a tenpai hand revealed at an exhaustive draw. */
  waits?: TileWait[];
};

export type ActionEgressEndOfRoundConfirmation = {
  /** Physical IDs of opened indicators; unopened dead-wall slots stay private. */
  deadWall?: { dora: number[]; ura?: number[] };
  sessionEnded?: boolean;
  revealedHands?: Record<number, RoundHandReveal>;
  type: 'egress_endOfRoundConfirmation';
  status: Draw | AbortiveDraw | Ron | Tsumo;
  indicators: number[];
  settlement: RoundScoreSettlement;
};

export type RoundScoreSettlement = {
  scores: Record<number, { before: number; change: number; after: number }>;
  riichiPool: { before: number; after: number };
};

export type PlayerSticker = { id: string; player: number; stickerId: string };
