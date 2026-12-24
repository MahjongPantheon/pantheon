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

import { onlineCharacters } from './onlineCharacterCatalog';

it('provides only stable IDs for the 18 playable characters in catalogue order', () => {
  expect(onlineCharacters).toStrictEqual([
    ...Array.from({ length: 14 }, (_, index) => ({ id: `female${index + 1}` })),
    ...Array.from({ length: 4 }, (_, index) => ({ id: `male${index + 1}` })),
  ]);
});
