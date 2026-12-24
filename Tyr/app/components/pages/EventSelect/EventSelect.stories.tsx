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
import { EventSelect } from './EventSelect';

export default {
  title: 'Pages / EventSelect',
  component: EventSelect,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <EventSelect {...args} />
      </div>
    );
  },
} satisfies Meta<typeof EventSelect>;

export const Default = {
  args: {
    player: {
      playerName: 'Player 1',
      id: 1,
      hasAvatar: false,
      lastUpdate: new Date().toString(),
    },
    events: [
      {
        id: 1,
        title: 'Event 1',
        description: 'Event 1 description',
        isOnline: false,
      },
      {
        id: 2,
        title: 'Event 2',
        description: 'Event 2 description',
        isOnline: false,
      },
      {
        id: 3,
        title: 'Event 3',
        description: 'Event 3 description',
        isOnline: false,
      },
      {
        id: 4,
        title: 'Event 4',
        description: 'Event 4 description',
        isOnline: false,
      },
      {
        id: 5,
        title: 'Event 5',
        description: 'Event 5 description',
        isOnline: false,
      },
    ],
    currentEvent: 2,
    onBackClick: () => {},
    onSettingClick: () => {},
    onSelectEvent: () => {},
  },
};
