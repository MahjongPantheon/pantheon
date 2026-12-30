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

import type { ReplayFrame } from './replay/model';
import type { PlayerCosmetics } from './cosmetics';

export const defaultSpectatorDelaySeconds = 300;
export const spectatorMatchPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type SpectatorPlayer = {
  onlineRating?: import('./tsclients/proto/frey.pb').OnlineRating;
  id: number;
  name: string;
  characterId?: string;
  bondUnlocked?: boolean;
};
export type SpectatorGame = {
  matchId: string;
  lobbyId: number;
  players: SpectatorPlayer[];
  delaySeconds: number;
  readyAt?: number;
  /** Current public progress; absent until the first deal or for older owners. */
  round?: number;
  honba?: number;
  /** Friendly games stay in the same list with an explicit label. */
  friendly?: boolean;
};
export type SpectatorTable = import('./gameAssistance').GameAssistance & {
  botPlayers?: number[];
  sticker?: import('./stickers').PlayerSticker;
  cosmetics?: Record<number, PlayerCosmetics>;
  frame: ReplayFrame;
  round: number;
  honba: number;
  redDora: boolean;
  tonpuusen: boolean;
  roundResult?: Omit<ActionEgressEndOfRoundConfirmation, 'deadWall'>;
  result?: SessionResult;
  ended?: boolean;
};
export type SpectatorPatch = {
  [K in keyof Omit<SpectatorTable, 'frame'>]?: SpectatorTable[K] | null;
} & {
  frame?: { [K in keyof ReplayFrame]?: ReplayFrame[K] | null };
};
export type SpectatorEntry = {
  sequence: number;
  at: number;
  state?: SpectatorTable;
  patch?: SpectatorPatch;
};
export type SpectatorStatus =
  | { status: 'waiting'; game: SpectatorGame; serverNow: number }
  | { status: 'watching'; game: SpectatorGame; entry: SpectatorEntry }
  | { status: 'ended'; lobbyId?: number }
  | { status: 'unavailable'; lobbyId?: number }
  | { status: 'interrupted'; lobbyId?: number };
export interface SpectatorClientEvents {
  clientAuth(data: { personId: number; authToken: string }): void;
  spectatorList(data: { lobbyId: number }): void;
  spectatorJoin(data: { matchId: string }): void;
  spectatorLeave(): void;
}
export interface SpectatorServerEvents {
  clientAuthResult(data: { success: boolean }): void;
  spectatorGames(data: { lobbyId: number; games: SpectatorGame[]; playingTables: number }): void;
  spectatorStatus(data: SpectatorStatus): void;
  spectatorEntries(data: { matchId: string; entries: SpectatorEntry[] }): void;
  spectatorError(data: { message: string }): void;
}

/** An explicit projection: wall arrays, seeds and player decision offers never enter this type. */
export function applySpectatorEntry(
  current: SpectatorTable | undefined,
  entry: SpectatorEntry
): SpectatorTable {
  if (!entry.state && (!current || !entry.patch)) throw new Error('Spectator snapshot required');
  const merge = (base: object, patch: object) => {
    const result = { ...base } as Record<string, unknown>;
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) delete result[key];
      else result[key] = value;
    }
    return result;
  };
  const table = entry.state
    ? structuredClone(entry.state)
    : ({
        ...merge(current!, entry.patch!),
        frame: merge(current!.frame, entry.patch!.frame ?? {}),
      } as SpectatorTable);
  // JSON encodes absent array elements as null. Keep replay's undefined sentinel,
  // including a valid declaration on the very first discard (index zero).
  table.frame.riichi = table.frame.riichi.map((position) => position ?? undefined);
  return table;
}
