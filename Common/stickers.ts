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

import { stickerCatalog } from './stickerCatalog';

export { stickerCatalog };
export type Sticker = (typeof stickerCatalog)[number];
export type StickerAccess = { characterId: string; bondUnlocked: boolean };
export type PlayerSticker = { id: string; player: number; stickerId: string };
export const stickerMotionMs = 100;
export const stickerHoldMs = 2000;
export const stickerDurationMs = stickerHoldMs + 2 * stickerMotionMs;
const byId = new Map(stickerCatalog.map((sticker) => [sticker.id, sticker]));
export const findSticker = (id: string) => byId.get(id);
export function availableStickers(access: StickerAccess) {
  return stickerCatalog.filter(
    (sticker) =>
      sticker.characterId === access.characterId &&
      (sticker.outfit === 'main' || access.bondUnlocked)
  );
}
export function canSendSticker(id: string, access: StickerAccess) {
  const sticker = findSticker(id);
  return (
    !!sticker &&
    sticker.characterId === access.characterId &&
    (sticker.outfit === 'main' || access.bondUnlocked)
  );
}
