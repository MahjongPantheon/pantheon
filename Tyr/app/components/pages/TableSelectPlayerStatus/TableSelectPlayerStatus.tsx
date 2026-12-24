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

import { IProps as PlayerProps, PlayerPlace } from '../../base/PlayerPlace/PlayerPlace';
import { FourSidedScreen } from '../../base/FourSidedScreen/FourSidedScreen';
import { BottomPanel } from '../../base/BottomPanel/BottomPanel';
import { Button } from '../../base/Button/Button';

import BackIcon from '../../../img/icons/arrow-left.svg?react';
import ForwardIcon from '../../../img/icons/arrow-right.svg?react';
import styles from './TableSelectPlayerStatus.module.css';

export type IProps = {
  toimen: PlayerProps;
  kamicha: PlayerProps;
  shimocha: PlayerProps;
  self: PlayerProps;

  bottomPanelText?: string;

  onGoBack: () => void;
  onGoForward: () => void;
  mayGoForward?: boolean;
  topRowUpsideDown?: boolean;
};

export const TableSelectPlayerStatus = (props: IProps) => {
  return (
    <div className={styles.wrapper} data-testid='tyr-select-player-status'>
      <div className={styles.mainArea}>
        <FourSidedScreen
          sideUp={
            <PlayerPlace
              upsideDown={props.topRowUpsideDown}
              testIdPrefix='tyr-select-player-toimen'
              {...props.toimen}
              points={undefined}
              showYakitori={false}
            />
          }
          sideLeft={
            <PlayerPlace
              {...props.kamicha}
              testIdPrefix='tyr-select-player-kamicha'
              points={undefined}
              showYakitori={false}
              buttons={{ ...props.kamicha.buttons, rotateActionIcons: 'ccw' }}
            />
          }
          sideDown={
            <PlayerPlace
              {...props.self}
              points={undefined}
              showYakitori={false}
              testIdPrefix='tyr-select-player-self'
            />
          }
          sideRight={
            <PlayerPlace
              {...props.shimocha}
              testIdPrefix='tyr-select-player-shimocha'
              points={undefined}
              showYakitori={false}
              buttons={{ ...props.shimocha.buttons, rotateActionIcons: 'cw' }}
            />
          }
          center={<></>}
        />
      </div>
      <BottomPanel>
        <Button
          variant='light'
          icon={<BackIcon />}
          size='lg'
          onClick={props.onGoBack}
          testId='tyr-select-player-back'
        />
        <div className={styles.outcomeTitle}>{props.bottomPanelText}</div>
        <Button
          variant='light'
          icon={<ForwardIcon />}
          disabled={!props.mayGoForward}
          size='lg'
          onClick={props.onGoForward}
          testId='tyr-select-player-next'
        />
      </BottomPanel>
    </div>
  );
};
