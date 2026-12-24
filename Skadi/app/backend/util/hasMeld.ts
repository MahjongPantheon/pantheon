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

export function hasMeld(melds: Meld[], meld: Meld) {
  const ids = new Set(meld.tileIds);
  return melds.some(
    (previous) =>
      previous.type === meld.type &&
      previous.tileIds.length === meld.tileIds.length &&
      previous.tileIds.every((id) => ids.has(id))
  );
}
