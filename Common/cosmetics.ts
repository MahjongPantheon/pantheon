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

/** Stable, bounded cosmetic IDs shared by the client and the live match owner. */
export const riichiSticks = ['classic', 'fish', 'wand', 'feather', 'drumstick'] as const;

/** Tile backs belong to the viewer; they are not sent as player cosmetics in matches. */
export const tileBackIds = ['cedar', 'obsidian', 'glacier', 'ember', 'porcelain'] as const;
export type PlayerCosmetics = {
  riichiStick: (typeof riichiSticks)[number];
};
export const defaultCosmetics: PlayerCosmetics = {
  riichiStick: 'classic',
};

/** Never accept asset URLs, arbitrary payload fields, or another player's identity. */
export function sanitizeCosmetics(value: unknown): PlayerCosmetics {
  const data = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const allowed = <T extends string>(choices: readonly T[], item: unknown, fallback: T): T =>
    choices.includes(item as T) ? (item as T) : fallback;
  return {
    riichiStick: allowed(riichiSticks, data.riichiStick, 'classic'),
  };
}
