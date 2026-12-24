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
import { TableRoundPreview } from './TableRoundPreview';
import { PlayerSide } from '../../base/ResultArrows/ResultArrowsProps';
import { PlayerPointsMode } from '../../../helpers/enums';

export default {
  title: 'Pages / TableRoundPreview',
  component: TableRoundPreview,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <TableRoundPreview {...args} />
      </div>
    );
  },
} satisfies Meta<typeof TableRoundPreview>;

export const Default = {
  args: {
    toimen: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'e',
      gotRiichiFromTable: 1,
      showInlineRiichi: true,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
    },
    kamicha: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'e',
      gotRiichiFromTable: 1,
      showInlineRiichi: true,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
    },
    shimocha: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'e',
      gotRiichiFromTable: 1,
      showInlineRiichi: true,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
    },
    self: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'e',
      gotRiichiFromTable: 1,
      showInlineRiichi: true,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
    },
    results: {
      arrows: [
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
      ],
    },
  },
};
