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
import { TableSelectPlayerStatus } from './TableSelectPlayerStatus';
import { PlayerButtonMode, PlayerPointsMode } from '../../../helpers/enums';

export default {
  title: 'Pages / TableSelectPlayerStatus',
  component: TableSelectPlayerStatus,
  decorators: [PageDecorator],
  render: (args) => {
    return (
      <div style={{ height: '500px' }}>
        <TableSelectPlayerStatus {...args} />
      </div>
    );
  },
} satisfies Meta<typeof TableSelectPlayerStatus>;

export const Default = {
  args: {
    toimen: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'e',
      showInlineRiichi: false,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
      buttons: {
        winButton: PlayerButtonMode.DISABLE,
        onWinButtonClick: () => {},
        loseButton: PlayerButtonMode.PRESSED,
        onLoseButtonClick: () => {},
        riichiButton: PlayerButtonMode.IDLE,
        onRiichiButtonClick: () => {},
        deadButton: PlayerButtonMode.IDLE,
        onDeadButtonClick: () => {},
      },
    },
    kamicha: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 's',
      showInlineRiichi: false,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
      buttons: {
        winButton: PlayerButtonMode.PRESSED,
        onWinButtonClick: () => {},
        loseButton: PlayerButtonMode.DISABLE,
        onLoseButtonClick: () => {},
        riichiButton: PlayerButtonMode.PRESSED,
        onRiichiButtonClick: () => {},
      },
    },
    shimocha: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'n',
      showInlineRiichi: false,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
      buttons: {
        winButton: PlayerButtonMode.IDLE,
        onWinButtonClick: () => {},
        loseButton: PlayerButtonMode.DISABLE,
        onLoseButtonClick: () => {},
        riichiButton: PlayerButtonMode.IDLE,
        onRiichiButtonClick: () => {},
        deadButton: PlayerButtonMode.IDLE,
        onDeadButtonClick: () => {},
      },
    },
    self: {
      id: 12,
      playerName: 'Player Testing',
      hasAvatar: false,
      lastUpdate: new Date().toString(),
      showYakitori: true,
      currentWind: 'w',
      showInlineRiichi: false,
      points: 34000,
      pointsMode: PlayerPointsMode.IDLE,
      penaltyPoints: 20000,
      onPlayerClick: () => {},
      buttons: {
        winButton: PlayerButtonMode.IDLE,
        onWinButtonClick: () => {},
        loseButton: PlayerButtonMode.DISABLE,
        onLoseButtonClick: () => {},
        riichiButton: PlayerButtonMode.IDLE,
        onRiichiButtonClick: () => {},
        deadButton: PlayerButtonMode.IDLE,
        onDeadButtonClick: () => {},
      },
    },

    onGoBack: () => {},
    onGoForward: () => {},
    mayGoForward: true,

    bottomPanelText: 'Ron',

    topRowUpsideDown: false,
  },
};
