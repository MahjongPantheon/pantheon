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

import { OtherTablesList } from './OtherTablesList';
import { PageDecorator } from '../../../../.storybook/PageDecorator';
import { Meta } from '@storybook/react-vite';

export default {
  title: 'Pages / OtherTablesList',
  component: OtherTablesList,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <OtherTablesList {...args} />
      </div>
    );
  },
} satisfies Meta<typeof OtherTablesList>;

export const Default = {
  args: {
    tables: Array.from({ length: 10 }).map((_, idx) => ({
      sessionHash: '123456',
      currentRoundIndex: idx + 1,
      players: [
        {
          id: 1,
          playerName: 'Player 1',
          hasAvatar: false,
          lastUpdate: new Date().toString(),
        },
        {
          id: 2,
          playerName: 'Player 2',
          hasAvatar: false,
          lastUpdate: new Date().toString(),
        },
        {
          id: 3,
          playerName: 'Player 3',
          hasAvatar: false,
          lastUpdate: new Date().toString(),
        },
        {
          id: 4,
          playerName: 'Player 4',
          hasAvatar: false,
          lastUpdate: new Date().toString(),
        },
      ],
      scores: [{ score: 10000 }, { score: 20000 }, { score: 30000 }, { score: 40000 }],
    })),
    onTableClick: () => {},
    onBackClick: () => {},
  },
};
