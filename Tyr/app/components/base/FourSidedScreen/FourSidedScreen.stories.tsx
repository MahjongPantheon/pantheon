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

import { FourSidedScreen } from './FourSidedScreen';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

export default {
  title: 'Molecules / FourSidedScreen',
  component: FourSidedScreen,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ width: '100%', height: '400px' }}>
        <FourSidedScreen {...args} />
      </div>
    );
  },
} satisfies Meta<typeof FourSidedScreen>;

export const Default = {
  args: {
    sideUp: (
      <div style={{ backgroundColor: '#fcc' }}>
        Test content for upper side
        <br />
        lol kek
        <br />
        top kek
      </div>
    ),
    sideLeft: (
      <div style={{ backgroundColor: '#cfc' }}>
        Test content for left side
        <br />
        lol kek
        <br />
        top kek
      </div>
    ),
    sideDown: (
      <div style={{ backgroundColor: '#ccf' }}>
        Test content for down side klfhashjashfjhasjf hasjfh
        <br />
        lol kek
        <br />
        top kek
      </div>
    ),
    sideRight: (
      <div style={{ backgroundColor: '#fcf' }}>
        Test content for right side asfhasjfhs ajfh alshfjh asfh
        <br />
        lol kek
        <br />
        top kek
      </div>
    ),
    center: (
      <div style={{ backgroundColor: '#ffc' }}>
        Test content for center
        <br />
        lol kek
        <br />
        top kek
      </div>
    ),
  },
};
