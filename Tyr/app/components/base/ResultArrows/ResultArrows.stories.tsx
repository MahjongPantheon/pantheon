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

import { ResultArrows } from './ResultArrows';
import { Meta } from '@storybook/react-vite';
import { PlayerSide } from './ResultArrowsProps';
import { PageDecorator } from '../../../../.storybook/PageDecorator';

const arrows = [
  {
    points: 1000,
    honbaPoints: 300,
    withRiichi: true,
    withPao: false,
    start: PlayerSide.LEFT,
    end: PlayerSide.BOTTOM,
  },
  {
    points: 1000,
    honbaPoints: 300,
    withRiichi: true,
    withPao: false,
    start: PlayerSide.RIGHT,
    end: PlayerSide.TOP,
  },
  {
    points: 1000,
    honbaPoints: 300,
    withRiichi: true,
    withPao: false,
    start: PlayerSide.LEFT,
    end: PlayerSide.RIGHT,
  },
  {
    points: 1000,
    honbaPoints: 300,
    withRiichi: true,
    withPao: false,
    start: PlayerSide.TOP,
    end: PlayerSide.BOTTOM,
  },
  {
    points: 1000,
    honbaPoints: 300,
    withRiichi: true,
    withPao: false,
    start: PlayerSide.LEFT,
    end: PlayerSide.TOP,
  },
  {
    points: 1000,
    honbaPoints: 300,
    withRiichi: true,
    withPao: false,
    start: PlayerSide.RIGHT,
    end: PlayerSide.BOTTOM,
  },
];

export default {
  title: 'Molecules / ResultArrows',
  component: ResultArrows,
  decorators: [PageDecorator],
  render: () => {
    return (
      <div
        style={{
          width: '300px',
          height: '300px',
        }}
      >
        <ResultArrows arrows={arrows} width={300} height={300} />
      </div>
    );
  },
} satisfies Meta<typeof ResultArrows>;

export const Default = {};
