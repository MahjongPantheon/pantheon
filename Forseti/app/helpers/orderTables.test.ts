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

// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { GameConfig, TableState } from 'tsclients/proto/atoms.pb';
import { orderTables } from './orderTables';

describe('games management table order', () => {
  const tables = [10, 2, 1].map((tableIndex) => TableState.initialize({ tableIndex }));

  it('orders tournament tables by numeric table index without changing the source order', () => {
    const result = orderTables(tables, GameConfig.initialize({ syncStart: true }));

    expect(result.map((table) => table.tableIndex)).toEqual([1, 2, 10]);
    expect(tables.map((table) => table.tableIndex)).toEqual([10, 2, 1]);
  });

  it('preserves the existing order for other events', () => {
    expect(orderTables(tables, GameConfig.initialize({ syncStart: false }))).toEqual(tables);
  });

  it('preserves the existing order until the event configuration loads', () => {
    expect(orderTables(tables, null)).toEqual(tables);
  });
});
