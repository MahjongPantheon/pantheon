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

/** -1 remains the legacy "clear replacement" request value. */
export const BOT_REPLACEMENT_ID = -2;
export const tournamentGraceMs = 3 * 60 * 1000;

export function isOnlineTournament(config: {
  isOnline?: boolean | number;
  syncStart?: boolean | number;
}) {
  return !!config.isOnline && !!config.syncStart;
}

export type TournamentLobby = {
  lobby: number;
  isTournament: boolean;
  seatingId: string;
  phase: 'none' | 'seated' | 'waiting' | 'running' | 'finished';
  deadline: number;
  tableIndex: number;
  ready: boolean;
  players: Array<{ id: number; name: string; ready: boolean; bot: boolean }>;
};
