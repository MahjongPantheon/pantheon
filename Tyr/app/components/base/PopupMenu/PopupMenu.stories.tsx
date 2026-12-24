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

import { PopupMenu } from './PopupMenu';
import { PopupMenuItem } from './PopupMenuItem';
import HomeIcon from '../../../img/icons/home.svg?react';
import LinkIcon from '../../../img/icons/link.svg?react';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

export default {
  title: 'Molecules / PopupMenu',
  component: PopupMenu,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div
        style={{
          position: 'relative',
          width: '500px',
          height: '500px',
        }}
      >
        <PopupMenu {...args}>
          <PopupMenuItem onClick={() => {}} label='Item1' />
          <PopupMenuItem onClick={() => {}} label='Item2' />
          <PopupMenuItem onClick={() => {}} label='Item3' icon={<HomeIcon />} />
          <PopupMenuItem onClick={() => {}} variant='primary' label='Item4' />
          <PopupMenuItem onClick={() => {}} label='Item5' rightIcon={<LinkIcon />} />
        </PopupMenu>
      </div>
    );
  },
} satisfies Meta<typeof PopupMenu>;

export const Default = {};
