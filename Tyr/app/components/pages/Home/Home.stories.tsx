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
import { Home } from './Home';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

export default {
  title: 'Pages / Home',
  component: Home,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <Home {...args} />
      </div>
    );
  },
} satisfies Meta<typeof Home>;

export const Default = {
  args: {
    eventName: 'My Test Event',
    canAccessAdminPanel: false,
    onAdminPanelClick: () => {},
    canStartGame: true,
    hasStartedGame: false,
    hasPrevGame: true,
    canSeeOtherTables: true,
    hasStat: true,
    showDonate: true,
  },
};

export const InGame = {
  args: {
    eventName: 'My Test Event',
    canAccessAdminPanel: false,
    onAdminPanelClick: () => {},
    canStartGame: false,
    hasStartedGame: true,
    hasPrevGame: true,
    canSeeOtherTables: true,
    hasStat: true,
    showDonate: true,
  },
};
