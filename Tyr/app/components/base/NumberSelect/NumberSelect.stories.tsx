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

import { NumberSelect } from './NumberSelect';
import { useState } from 'react';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

const options = [
  { value: 1, label: 'Item 1' },
  { value: 2, label: 'Item 2' },
  { value: 3, label: 'Item 3' },
  { value: 4, label: 'Item 4' },
  { value: 5, label: 'Item 5' },
  { value: 6, label: 'Item 6' },
  { value: 7, label: 'Item 7' },
  { value: 8, label: 'Item 8' },
  { value: 9, label: 'Item 9' },
  { value: 10, label: 'Item 10' },
  { value: 11, label: 'Item 11' },
  { value: 12, label: 'Item 12' },
];

export default {
  title: 'Molecules / NumberSelect',
  component: NumberSelect,
  decorators: [PageDecorator],
  render: () => {
    const [selectedIndex, setSelectedIndex] = useState(0);
    return (
      <div
        style={{
          width: '200px',
          height: '200px',
        }}
      >
        <NumberSelect options={options} selectedIndex={selectedIndex} onChange={setSelectedIndex} />
      </div>
    );
  },
} satisfies Meta<typeof NumberSelect>;

export const Default = {};
