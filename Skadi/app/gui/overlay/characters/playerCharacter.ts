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

import type { BaseCharacterType, CharacterType } from './CharacterType';
import { guestCharacter, isGuestId } from '../../../../../Common/guests';

export function isHumanCharacter(value: string): value is Exclude<BaseCharacterType, 'charbot'> {
  return /^(female([1-9]|1[0-4])|male[1-4])$/.test(value);
}

export function baseCharacter(value: CharacterType): BaseCharacterType {
  return value.replace(/_bond$/, '') as BaseCharacterType;
}

export function outfitCharacter(value: string, bond: boolean): CharacterType {
  return isHumanCharacter(value) ? (bond ? `${value}_bond` : value) : 'female1';
}

/** Character identity belongs to the player seat, independently of the viewing seat. */
export function playerCharacter(player: number, selected?: string): CharacterType {
  if (isGuestId(player)) return guestCharacter;
  if (
    (player < 0 && !isHumanCharacter(selected?.replace(/_bond$/, '') ?? '')) ||
    selected === 'charbot'
  )
    return 'charbot';
  if (!selected) return 'female1';
  const base = selected.replace(/_bond$/, '');
  return outfitCharacter(base, selected.endsWith('_bond'));
}
