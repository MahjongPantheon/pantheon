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

import { expect, it } from 'vitest';
import {
  calcDimmedBackground,
  calcDimmedText,
  dimmedColors,
  getThemeOptions,
  themeOptions,
} from './theme';

it('uses the standard palette by default and swaps in the dimmed palette on request', () => {
  expect(getThemeOptions()).toBe(themeOptions);
  expect(getThemeOptions(true)).toEqual({ ...themeOptions, colors: dimmedColors });
  expect(calcDimmedBackground()).toBe('#e3fafc');
  expect(calcDimmedText()).toBe('#228be6');
});

it.each([
  [false, false, '#e3fafc', '#228be6'],
  [true, false, '#edf2f7', '#40678c'],
  [false, true, '#14283a', '#228be6'],
  [true, true, '#14283a', '#40678c'],
] as const)('uses dimmed=%s dark=%s colors consistently', (dimmed, dark, background, text) => {
  expect(calcDimmedBackground(dimmed, dark)).toBe(background);
  expect(calcDimmedText(dimmed, dark)).toBe(text);
  expect(calcDimmedBackground(dimmed, dark, '#123456')).toBe(
    !dimmed && !dark ? '#123456' : background
  );
  expect(calcDimmedText(dimmed, dark, '#654321')).toBe(!dimmed && !dark ? '#654321' : text);
});
