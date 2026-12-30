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

import { Ruleset } from '../rulesets/Ruleset';

export type CurrentState = {
  sessionFinished?: boolean;
  currentRound: number; // 0-3 easts, 4-7 souths, 7-11 wests
  honbaCount: number;
  riichiCount: number; // riichi on table
  scores: Record<number, number>;
  roundState: {
    wall: number[];
    deadWall: number[];
    diceValue: number;
    discards: Record<number, number[]>;
    riichi: Record<number, number>;
    pendingRiichi?: number; // Declarer's player ID until the discard's Ron window closes.
    passedRon?: Record<number, boolean>;
    ippatsuBroken: Record<number, boolean>;
    pao: Record<number, boolean>;
    doubleRiichi: Record<number, boolean>;
    melds: Record<number, Meld[]>;
    hands: Record<number, number[]>;
    kanCount: number;
    pendingKanDora?: number;
    pendingKanDraw?: 'immediate' | 'delayed';
    tileToRob?: number;
    rinshan?: boolean;
    currentMoveIdx: number;
    currentMovePlayerIndex: number;
  };
  players: number[]; // initial e-s-w-n
  ruleset: Ruleset;
};

export const makeNewState: (players: number[], ruleset: Ruleset) => CurrentState = (
  players,
  ruleset
) => ({
  currentRound: 0,
  honbaCount: 0,
  riichiCount: 0,
  scores: {},
  roundState: {
    wall: [],
    deadWall: [],
    diceValue: 0,
    discards: {},
    riichi: {},
    ippatsuBroken: {},
    pao: {},
    doubleRiichi: {},
    melds: {},
    hands: {},
    kanCount: 0,
    currentMoveIdx: 0,
    currentMovePlayerIndex: 0,
  },
  players,
  ruleset,
});

export const serializeState: (state: CurrentState) => string = (state) => {
  return JSON.stringify(state);
};

export const deserializeState: (str: string | null) => CurrentState = (str) => {
  if (!str) {
    throw new Error('No data found');
  }
  return JSON.parse(str) as CurrentState;
};
