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

import { HandOfPlayer, IProps as HandOfPlayerProps } from '../../base/HandOfPlayer/HandOfPlayer';
import { TabbedView } from '../../base/TabbedView/TabbedView';
import { Player } from '../../base/Player/Player';
import { BottomPanel } from '../../base/BottomPanel/BottomPanel';
import { Button } from '../../base/Button/Button';

import BackIcon from '../../../img/icons/arrow-left.svg?react';
import ForwardIcon from '../../../img/icons/arrow-right.svg?react';
import styles from './Hand.module.css';
import { PlayerDescriptor } from '../../../helpers/interfaces';

export type IProps = {
  hands: Array<PlayerDescriptor & HandOfPlayerProps>;

  bottomPanelText: string;
  onBackClick: () => void;
  canGoNext: boolean;
  onNextClick: () => void;

  onPlayerChange?: (id: number) => void;
};

export const Hand = ({
  hands,
  bottomPanelText,
  canGoNext,
  onNextClick,
  onBackClick,
  onPlayerChange,
}: IProps) => {
  return (
    <div className={styles.wrapper} data-testid='tyr-hand'>
      <TabbedView
        testIdPrefix='tyr-hand-player-tab'
        onTabChange={(index) => onPlayerChange?.(hands[index].id!)}
        tabs={hands.map((hand) => ({
          id: hand.playerId,
          title: (
            <Player
              id={hand.id}
              playerName={hand.playerName}
              lastUpdate={hand.lastUpdate}
              hasAvatar={hand.hasAvatar}
              size='md'
            />
          ),
          content: <HandOfPlayer {...hand} />,
        }))}
      />
      <BottomPanel>
        <Button
          variant='light'
          icon={<BackIcon />}
          size='lg'
          onClick={onBackClick}
          testId='tyr-hand-back'
        />
        <div className={styles.outcomeTitle}>{bottomPanelText}</div>
        <Button
          variant='light'
          icon={<ForwardIcon />}
          size='lg'
          onClick={onNextClick}
          disabled={!canGoNext}
          testId='tyr-hand-next'
        />
      </BottomPanel>
    </div>
  );
};
