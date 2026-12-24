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

import { i18n } from '../../i18n';
import CloseIcon from '../../../img/icons/close.svg?react';
import ShuffleIcon from '../../../img/icons/shuffle.svg?react';
import SaveIcon from '../../../img/icons/check.svg?react';
import BackIcon from '../../../img/icons/arrow-left.svg?react';
import styles from './NewGame.module.css';
import { StaticSelector } from '../../base/StaticSelector/StaticSelector';
import { Button } from '../../base/Button/Button';
import { useContext } from 'react';

type IProps = {
  east?: string;
  south?: string;
  west?: string;
  north?: string;
  showNorth?: boolean;
  canSave: boolean;
  onBackClick: () => void;
  onShuffleClick: () => void;
  onSaveClick: () => void;
  onClearClick: () => void;
  onPlayerClick: (side: string) => void;
};

export const NewGame = (props: IProps) => {
  const loc = useContext(i18n);
  const {
    east,
    south,
    west,
    north,
    showNorth = true,
    canSave,
    onBackClick,
    onShuffleClick,
    onSaveClick,
    onClearClick,
    onPlayerClick,
  } = props;

  return (
    <div className={styles.wrapper} data-testid='tyr-new-game'>
      <Button
        variant='light'
        icon={<BackIcon />}
        size='lg'
        onClick={onBackClick}
        testId='tyr-new-game-back'
      />
      <div className={styles.content}>
        <div className={styles.players}>
          <StaticSelector
            testId='tyr-new-game-player-east'
            wind='東'
            placeholder={loc._t('select player')}
            playerName={east}
            onPlayerClick={() => onPlayerClick('東')}
          />
          <StaticSelector
            testId='tyr-new-game-player-south'
            wind='南'
            placeholder={loc._t('select player')}
            playerName={south}
            onPlayerClick={() => onPlayerClick('南')}
          />
          <StaticSelector
            testId='tyr-new-game-player-west'
            wind='西'
            placeholder={loc._t('select player')}
            playerName={west}
            onPlayerClick={() => onPlayerClick('西')}
          />
          {showNorth && (
            <StaticSelector
              testId='tyr-new-game-player-north'
              wind='北'
              placeholder={loc._t('select player')}
              playerName={north}
              onPlayerClick={() => onPlayerClick('北')}
            />
          )}
        </div>

        <div className={styles.buttons}>
          <Button
            variant='contained'
            size='fullwidth'
            icon={<CloseIcon />}
            onClick={onClearClick}
            testId='tyr-new-game-clear'
          >
            {loc._t('Clear players')}
          </Button>

          <Button
            variant='contained'
            size='fullwidth'
            icon={<ShuffleIcon />}
            onClick={onShuffleClick}
            testId='tyr-new-game-shuffle'
          >
            {loc._t('Shuffle players')}
          </Button>

          <Button
            variant='contained'
            disabled={!canSave}
            size='fullwidth'
            icon={<SaveIcon />}
            onClick={onSaveClick}
            testId='tyr-new-game-start'
          >
            {loc._t('Start game')}
          </Button>
        </div>
      </div>
    </div>
  );
};
