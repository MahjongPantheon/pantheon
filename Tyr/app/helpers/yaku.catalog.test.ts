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

import { yakuList, yakuMap, sortByViewPriority, YakuId } from './yaku';
import { I18nService } from '../services/i18n';
import { Storage } from '../../../Common/storage';
import { StorageStrategyServer } from '../../../Common/storageStrategyServer';

it('has unique IDs and translated full and short labels for every selectable yaku', async () => {
  const storage = new Storage();
  storage.setStrategy(new StorageStrategyServer());
  storage.setLang('en');
  const i18n = new I18nService(storage);
  await new Promise<string>((resolve, reject) => {
    i18n.init(resolve, reject);
  });
  expect(new Set(yakuList.map((y) => y.id)).size).toBe(yakuList.length);
  for (const yaku of yakuList) {
    expect(yakuMap[yaku.id]).toBe(yaku);
    expect(yaku.name(i18n).trim().length).toBeGreaterThan(0);
    expect(yaku.shortName(i18n).trim().length).toBeGreaterThan(0);
  }
  expect(yakuMap[YakuId.RIICHI].name(i18n)).toBe('Riichi');
});

it('sorts a selection by UI priority without inserting unselected yaku or mutating the input', () => {
  const selected = [yakuMap[YakuId.PINFU], yakuMap[YakuId.RIICHI], yakuMap[YakuId.TANYAO]];
  const before = [...selected];
  const sorted = sortByViewPriority(selected);
  expect(sorted.map((y) => y.id)).toEqual([YakuId.RIICHI, YakuId.TANYAO, YakuId.PINFU]);
  expect(selected).toEqual(before);
  expect(sortByViewPriority([])).toEqual([]);
});
