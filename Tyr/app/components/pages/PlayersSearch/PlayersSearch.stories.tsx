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

import { PageDecorator } from '../../../../.storybook/PageDecorator';
import { Meta } from '@storybook/react-vite';
import { PlayersSearch } from './PlayersSearch';

export default {
  title: 'Pages / PlayerSearch',
  component: PlayersSearch,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <PlayersSearch {...args} />
      </div>
    );
  },
} satisfies Meta<typeof PlayersSearch>;

export const Default = {
  args: {
    users: Array.from({ length: 10 }).map((_, index) => ({
      id: index + 1,
      playerName: 'Player ' + (index + 1),
      tenhouId: '',
      ignoreSeating: false,
      hasAvatar: false,
      lastUpdate: new Date().toString(),
    })),
    onUserClick: () => {},
    onBackClick: () => {},
  },
};
