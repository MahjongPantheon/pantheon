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

/** The engine settles current-round deposits at round end. Project spendable balances meanwhile. */
export function riichiScores(scores: Record<number, number>, players: number[]) {
  const deposits = new Set(players);
  return Object.fromEntries(
    Object.entries(scores).map(([id, score]) => [id, score - (deposits.has(Number(id)) ? 1000 : 0)])
  );
}
