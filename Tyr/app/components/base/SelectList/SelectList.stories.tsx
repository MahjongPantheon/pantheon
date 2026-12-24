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

import { SelectList } from './SelectList';
import { Meta } from '@storybook/react-vite';
import { Player } from '../Player/Player';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

const items = [
  { id: 1, label: 'Item 1' },
  { id: 2, label: 'Item 2' },
  { id: 3, label: 'Item 3' },
  {
    id: 4,
    label: (
      <Player
        playerName='Player 1'
        id={12}
        size='lg'
        lastUpdate={new Date().toString()}
        hasAvatar={false}
      />
    ),
  },
  { id: 5, label: 'Item 5' },
  { id: 6, label: 'Item 6' },
  { id: 7, label: 'Item 7' },
];

export default {
  title: 'Molecules / SelectList',
  component: SelectList,
  decorators: [PageDecorator],
  render: () => {
    return (
      <div
        style={{
          position: 'relative',
          width: '500px',
          height: '500px',
        }}
      >
        <SelectList currentSelection={3} items={items} onSelect={() => {}} />
      </div>
    );
  },
} satisfies Meta<typeof SelectList>;

export const Default = {};
