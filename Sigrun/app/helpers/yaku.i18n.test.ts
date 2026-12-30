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

import { expect, it } from 'vitest';
import { yakuList, YakuId } from './yaku';
import { I18nService } from '../services/i18n';
import { Storage } from '../../../Common/storage';
import { StorageStrategyServer } from '../../../Common/storageStrategyServer';

it.each([
  ['jp', '三色同順', ['自風：東', '自風：南', '自風：西', '自風：北']],
  ['cn', '三色同顺', ['自风：东', '自风：南', '自风：西', '自风：北']],
  ['ko', '삼색동순', ['자풍: 동', '자풍: 남', '자풍: 서', '자풍: 북']],
  ['de', 'Sanshoku', ['Sitzwind: Ost', 'Sitzwind: Süd', 'Sitzwind: West', 'Sitzwind: Nord']],
] as const)(
  'uses the correct Sanshoku spelling and seat-wind labels in %s (#1045)',
  async (language, sanshoku, winds) => {
    const storage = new Storage();
    storage.setStrategy(new StorageStrategyServer());
    storage.setLang(language);
    const i18n = new I18nService(storage);
    await new Promise<string>((resolve, reject) => {
      i18n.init(resolve, reject);
    });
    const label = (id: YakuId) => yakuList.find((yaku) => yaku.id === id)!.name(i18n);
    expect(label(YakuId.SANSHOKUDOUJUN)).toBe(sanshoku);
    expect(
      [
        YakuId.EAST_SEAT_WIND,
        YakuId.SOUTH_SEAT_WIND,
        YakuId.WEST_SEAT_WIND,
        YakuId.NORTH_SEAT_WIND,
      ].map(label)
    ).toEqual(winds);
  }
);
