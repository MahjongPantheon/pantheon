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

export type LobbyChatModeration = { lobby: number; canModerate: boolean; muted: boolean };
export type LobbyOnlinePlayer = { id: number; name: string; muted: boolean };
export type LobbyOnlinePlayers = { lobby: number; players: LobbyOnlinePlayer[] };
export type LobbyMuteChange = { lobby: number; personId: number; muted: boolean };
export type LobbyModerationFailure = {
  lobby: number;
  action: 'list' | 'mute';
  reason: 'forbidden' | 'unavailable';
};

/** Display names remain literal; collation follows the interface language. */
export function sortLobbyPlayers(players: LobbyOnlinePlayer[], locale: string) {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  return [...players].sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id);
}
