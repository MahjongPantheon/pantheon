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
import { GameResult } from './GameResult';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

export default {
  title: 'Pages / GameResult',
  component: GameResult,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <GameResult {...args} />
      </div>
    );
  },
} satisfies Meta<typeof GameResult>;

export const Default = {
  args: {
    showRepeatButton: true,
    results: [
      {
        sessionHash: '12345',
        eventId: 1,
        playerId: 1,
        score: 10000,
        ratingDelta: -10000,
        place: 4,
        title: 'Player 1',
        hasAvatar: false,
        lastUpdate: new Date().toString(),
      },
      {
        sessionHash: '12345',
        eventId: 1,
        playerId: 2,
        score: 25000,
        ratingDelta: 0,
        place: 3,
        title: 'Player 2',
        hasAvatar: false,
        lastUpdate: new Date().toString(),
      },
      {
        sessionHash: '12345',
        eventId: 1,
        playerId: 3,
        score: 30000,
        ratingDelta: 5000,
        place: 2,
        title: 'Player 3',
        hasAvatar: false,
        lastUpdate: new Date().toString(),
      },
      {
        sessionHash: '12345',
        eventId: 1,
        playerId: 4,
        score: 40000,
        ratingDelta: 10000,
        place: 1,
        title: 'Player 4',
        hasAvatar: false,
        lastUpdate: new Date().toString(),
      },
    ],
    onCheckClick: () => {},
    onRepeatClick: () => {},
    onLogClick: () => {},
  },
};

export const NoResults = {
  args: {
    results: [],
    showRepeatButton: false,
    onCheckClick: () => {},
    onRepeatClick: () => {},
  },
};
