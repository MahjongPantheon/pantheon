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
import { BottomPanel } from './BottomPanel';
import { Button } from '../Button/Button';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

export default {
  title: 'Atoms / BottomPanel',
  component: BottomPanel,
  decorators: [PageDecorator],
  render: () => {
    return (
      <div
        style={{
          width: '200px',
          height: '200px',
          display: 'flex',
          justifyContent: 'space-between',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        <div>Something on page</div>
        <BottomPanel>
          <Button variant='light'>Button</Button>
          <Button variant='light'>Button</Button>
          <Button variant='light'>Button</Button>
          <Button variant='light'>Button</Button>
          <Button variant='light'>Button</Button>
        </BottomPanel>
      </div>
    );
  },
} satisfies Meta<typeof Button>;

export const Default = {};
