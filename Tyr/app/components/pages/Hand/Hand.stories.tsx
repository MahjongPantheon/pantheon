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

import { Meta } from '@storybook/react-vite';

import { Hand } from './Hand';
import { YakuId } from '../../../helpers/yaku';
import { yakuCommon, yakuRare, yakumans } from '../../../helpers/yakuLists';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

export default {
  title: 'Pages / Hand',
  component: Hand,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '400px' }}>
        <Hand {...args} />
      </div>
    );
  },
} satisfies Meta<typeof Hand>;

export const Default = {
  args: {
    bottomPanelText: 'Double ron',
    onBackClick: () => {},
    canGoNext: false,
    onNextClick: () => {},

    hands: [
      {
        id: 1,
        playerName: 'Player 1',
        hasAvatar: false,
        lastUpdate: new Date().toString(),
        yaku: [...yakuCommon, ...yakuRare, ...yakumans].map((y) => y.id),
        selectedYaku: [YakuId.TANYAO, YakuId.PINFU],
        disabledYaku: [YakuId.CHIITOITSU],
        onYakuClick: () => {},
        isYakuman: false,
        yakuHan: 2,
        doraCount: 1,
        doraValues: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
        onDoraSelected: () => {},
        fuCount: 20,
        fuValues: [20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
        onFuSelected: () => {},
      },
      {
        id: 2,
        playerName: 'Player 2',
        hasAvatar: false,
        lastUpdate: new Date().toString(),
        yaku: [...yakuCommon, ...yakuRare, ...yakumans].map((y) => y.id),
        selectedYaku: [YakuId.YAKUHAI1, YakuId.HONITSU],
        disabledYaku: [YakuId.CHIITOITSU],
        onYakuClick: () => {},
        isYakuman: false,
        yakuHan: 3,
        doraCount: 1,
        doraValues: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
        onDoraSelected: () => {},
        fuCount: 20,
        fuValues: [20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
        onFuSelected: () => {},
      },
    ],
  },
};
