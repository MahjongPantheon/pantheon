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

import { i18n } from '../../../i18n';
import type { Yaku } from 'riichi-rs-bundlers';

// Njord sends riichi-rs Yaku IDs. Import only the type, without loading the WASM scorer.
const names: Readonly<Record<number, string>> = {
  get 0() {
    return i18n._t('Kokushi musou (13-sided)');
  },
  get 1() {
    return i18n._t('Kokushi musou');
  },
  get 2() {
    return i18n._t('Chuuren poutou (9-sided)');
  },
  get 3() {
    return i18n._t('Chuuren poutou');
  },
  get 4() {
    return i18n._t('Suuankou tanki');
  },
  get 5() {
    return i18n._t('Suuankou');
  },
  get 6() {
    return i18n._t('Daisuushii');
  },
  get 7() {
    return i18n._t('Shousuushii');
  },
  get 8() {
    return i18n._t('Daisangen');
  },
  get 9() {
    return i18n._t('Tsuuiisou');
  },
  get 10() {
    return i18n._t('Ryuuiisou');
  },
  get 11() {
    return i18n._t('Chinroutou');
  },
  get 12() {
    return i18n._t('Suukantsu');
  },
  get 13() {
    return i18n._t('Tenhou');
  },
  get 14() {
    return i18n._t('Chiihou');
  },
  get 15() {
    return i18n._t('Renhou');
  },
  get 16() {
    return i18n._t('Daisharin');
  },
  get 17() {
    return i18n._t('Chinitsu');
  },
  get 18() {
    return i18n._t('Honitsu');
  },
  get 19() {
    return i18n._t('Ryanpeikou');
  },
  get 20() {
    return i18n._t('Junchan');
  },
  get 21() {
    return i18n._t('Chanta');
  },
  get 22() {
    return i18n._t('Toitoi');
  },
  get 23() {
    return i18n._t('Honroutou');
  },
  get 24() {
    return i18n._t('Sankantsu');
  },
  get 25() {
    return i18n._t('Shousangen');
  },
  get 26() {
    return i18n._t('Sanshoku doukou');
  },
  get 27() {
    return i18n._t('Sanankou');
  },
  get 28() {
    return i18n._t('Chiitoitsu');
  },
  get 29() {
    return i18n._t('Double riichi');
  },
  get 30() {
    return i18n._t('Ittsu');
  },
  get 31() {
    return i18n._t('Sanshoku');
  },
  get 32() {
    return i18n._t('Tanyao');
  },
  get 33() {
    return i18n._t('Pinfu');
  },
  get 34() {
    return i18n._t('Iipeikou');
  },
  get 35() {
    return i18n._t('Menzentsumo');
  },
  get 36() {
    return i18n._t('Riichi');
  },
  get 37() {
    return i18n._t('Ippatsu');
  },
  get 38() {
    return i18n._t('Rinshan kaihou');
  },
  get 39() {
    return i18n._t('Chankan');
  },
  get 40() {
    return i18n._t('Haitei');
  },
  get 41() {
    return i18n._t('Houtei');
  },
  get 42() {
    return i18n._t('East round wind');
  },
  get 43() {
    return i18n._t('South round wind');
  },
  get 44() {
    return i18n._t('West round wind');
  },
  get 45() {
    return i18n._t('North round wind');
  },
  get 46() {
    return i18n._t('East seat wind');
  },
  get 47() {
    return i18n._t('South seat wind');
  },
  get 48() {
    return i18n._t('West seat wind');
  },
  get 49() {
    return i18n._t('North seat wind');
  },
  get 50() {
    return i18n._t('Haku');
  },
  get 51() {
    return i18n._t('Hatsu');
  },
  get 52() {
    return i18n._t('Chun');
  },
  get 53() {
    return i18n._t('Dora');
  },
  get 54() {
    return i18n._t('Ura dora');
  },
  get 55() {
    return i18n._t('Aka dora');
  },
} satisfies Record<Yaku, string>;

export const yakuName = (id: string) =>
  names[Number(id)] ?? (/^\d+$/.test(id) ? i18n._t('Yaku %1', [id]) : id);

const resultPriorities: Readonly<Record<number, number>> = {
  29: 0, // Double riichi
  36: 0, // Riichi
  37: 1, // Ippatsu
  35: 2, // Menzentsumo
  32: 3, // Tanyao
  33: 4, // Pinfu
  34: 5, // Iipeikou
};

function resultPriority(id: string) {
  const yaku = Number(id);
  if (resultPriorities[yaku] !== undefined) return resultPriorities[yaku];
  if (yaku >= 42 && yaku <= 52) return 6; // Round winds, seat winds and dragons
  if (yaku >= 53 && yaku <= 55) return 8; // Dora, ura dora and aka dora
  return 7;
}

/** Stable ordering also defines the winner page's sequential reveals. */
export const orderedYaku = (yaku: Readonly<Record<string, number>>) =>
  Object.entries(yaku).sort(([a], [b]) => resultPriority(a) - resultPriority(b));

/** The server encodes yakuman as 13/26 han in yaku, with a zero total han. */
export const yakuValue = (han: number, yakuman: boolean) =>
  yakuman && han >= 13
    ? han === 13
      ? i18n._t('Yakuman')
      : i18n._t('%1 × yakuman', [han / 13])
    : i18n._t('%1 han', [han]);
