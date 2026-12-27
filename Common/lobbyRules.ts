/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
/** Public effective rules shared by the engine and read-only lobby view. */
export interface LobbyRules {
  title: string;
  uma: [number, number, number, number];
  equalizeUma: boolean;
  oka: number;
  excludedYaku: string[];
  goalPoints: number;
  playAdditionalRounds: boolean;
  riichiGoesToWinner: boolean;
  startPoints: number;
  atamahane: boolean;
  tobi: boolean;
  kazoeYakuman: boolean;
  kiriageMangan: boolean;
  kuitan: boolean;
  akadora: boolean;
  agariyame: boolean;
  stackingYakumans: boolean;
  nagashiMangan: boolean;
  yakuWithPao: string[];
  tonpuusen: boolean;
  turnDuration?: import('./tsclients/proto/atoms.pb').TurnDuration;
  disableDoraHighlights?: boolean;
  disableWaitPopups?: boolean;
  /** Open/added-kan dora opens on the discard or before the next replacement draw. */
  delayedKanDora?: boolean;
}
