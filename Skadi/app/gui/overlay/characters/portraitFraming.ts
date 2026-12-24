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
import { baseCharacter } from './playerCharacter';
import { bondPortraitFraming } from './bondPortraitFraming';

type HumanCharacter = Exclude<BaseCharacterType, 'charbot'>;
type PortraitFraming = {
  width: number;
  height: number;
  headCenter: number;
  headSize: number;
  headTop?: number;
};

// Portrait dimensions and face reference squares, excluding hair, hats and accessories.
// Match the avatar crop measurements when replacing artwork so poses do not change scale.
export const portraitFraming: Record<HumanCharacter, PortraitFraming> = {
  female1: { width: 722, height: 1590, headCenter: 386, headSize: 300 },
  female2: { width: 836, height: 1588, headCenter: 438, headSize: 290 },
  female3: { width: 829, height: 1495, headCenter: 398, headSize: 300 },
  female4: { width: 926, height: 1610, headCenter: 498, headSize: 280 },
  female5: { width: 743, height: 1416, headCenter: 375, headSize: 230 },
  female6: { width: 661, height: 2151, headCenter: 270, headSize: 330 },
  female7: { width: 847, height: 1661, headCenter: 584, headSize: 280 },
  female8: { width: 584, height: 1579, headCenter: 299, headSize: 300 },
  female9: { width: 676, height: 1630, headCenter: 383, headSize: 300 },
  female10: { width: 765, height: 1612, headCenter: 354, headSize: 290 },
  female11: { width: 621, height: 1543, headCenter: 363, headSize: 230, headTop: 80 },
  female12: { width: 1024, height: 1536, headCenter: 496, headSize: 296 },
  female13: { width: 700, height: 1597, headCenter: 403, headSize: 284 },
  female14: { width: 681, height: 1444, headCenter: 312, headSize: 270 },
  male1: { width: 571, height: 1891, headCenter: 298, headSize: 300 },
  male2: { width: 770, height: 2042, headCenter: 340, headSize: 300 },
  male3: { width: 702, height: 2171, headCenter: 380, headSize: 290 },
  male4: { width: 705, height: 1853, headCenter: 223, headSize: 300 },
};

export function characterFraming(character: CharacterType): PortraitFraming {
  const base = baseCharacter(character);
  if (base === 'charbot') return { width: 758, height: 2075, headCenter: 330, headSize: 300 };
  return character.endsWith('_bond') ? bondPortraitFraming[base] : portraitFraming[base];
}

/** Shared menu/results framing, calibrated to the regular male portraits' face scale. */
export function portraitLayout(character: CharacterType, width: number, height: number) {
  const framing = characterFraming(character);
  const headSize = Math.min(height * 0.19, width * 0.29) * 1.25;
  const scale = headSize / framing.headSize;
  return {
    left: width * 0.75 - framing.headCenter * scale,
    top: height * 0.1 - (framing.headTop ?? 0) * scale,
    width: framing.width * scale,
    height: framing.height * scale,
    headSize,
    headCenter: framing.headCenter / framing.headSize,
    widthPerHead: framing.width / framing.headSize,
  };
}
