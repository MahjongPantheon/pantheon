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

import type { SpectatorPlayer } from './spectator';

export const friendlyRoomPattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export type FriendlyPlayer = SpectatorPlayer & { ready: boolean; bot?: boolean; botKey?: string };
export type FriendlyBotChange = { roomId: string; slot: number; bot: boolean; botKey?: string };
export type FriendlyRoom = {
  id: string;
  ownerId: number;
  revision: number;
  status: 'waiting' | 'starting' | 'started';
  players: Array<FriendlyPlayer | null>;
  matchId?: string;
};
export type FriendlyRoomFailure = {
  reason: 'full' | 'unavailable' | 'busy' | 'missing';
};
