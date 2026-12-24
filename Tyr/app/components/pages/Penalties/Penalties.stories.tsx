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
import { Penalties } from './Penalties';

export default {
  title: 'Pages / Penalties',
  component: Penalties,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <Penalties {...args} />
      </div>
    );
  },
} satisfies Meta<typeof Penalties>;

export const Default = {
  args: {
    onBackClick: () => {},
    penaltiesList: [
      {
        id: 1,
        amount: 3000,
        reason: 'Bad behavior',
        isCancelled: false,
      },
      {
        id: 2,
        amount: 5000,
        reason: 'Too much noise',
        isCancelled: false,
      },
      {
        id: 3,
        amount: 10000,
        reason: 'Cheating',
        isCancelled: true,
      },
    ],
  },
};
