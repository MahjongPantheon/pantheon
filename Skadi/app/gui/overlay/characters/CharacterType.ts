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

export type BaseCharacterType =
  | 'charbot'
  | 'male1'
  | 'male2'
  | 'male3'
  | 'male4'
  | 'female1'
  | 'female2'
  | 'female3'
  | 'female4'
  | 'female5'
  | 'female6'
  | 'female7'
  | 'female8'
  | 'female9'
  | 'female10'
  | 'female11'
  | 'female12'
  | 'female13'
  | 'female14';

export type CharacterType = BaseCharacterType | `${Exclude<BaseCharacterType, 'charbot'>}_bond`;
