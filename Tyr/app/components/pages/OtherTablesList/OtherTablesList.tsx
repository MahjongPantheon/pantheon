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

import { ActionButton } from '../../base/ActionButton/ActionButton';
import { useContext } from 'react';
import { i18n } from '../../i18n';
import { Button } from '../../base/Button/Button';
import BackIcon from '../../../img/icons/arrow-left.svg?react';
import { Player } from '../../base/Player/Player';
import styles from './OtherTablesList.module.css';
import { PlayerDescriptor } from '../../../helpers/interfaces';

type IProps = {
  tables: Array<{
    sessionHash: string;
    currentRoundIndex: number;
    players: Array<PlayerDescriptor & { title?: string }>;
    scores: Array<{ score: number }>;
  }>;
  onTableClick: (hash: string) => void;
  onBackClick: () => void;
  error?: string;
  onRetryClick?: () => void;
};

const roundsMap: { [key: number]: string } = {
  1: '東1',
  2: '東2',
  3: '東3',
  4: '東4',
  5: '南1',
  6: '南2',
  7: '南3',
  8: '南4',
  9: '西1',
  10: '西2',
  11: '西3',
  12: '西4',
};

export const OtherTablesList = ({
  onTableClick,
  onBackClick,
  tables,
  error,
  onRetryClick,
}: IProps) => {
  const loc = useContext(i18n);
  return (
    <div className={styles.wrapper} data-testid='tyr-other-tables'>
      <Button
        variant='light'
        icon={<BackIcon />}
        size='lg'
        onClick={onBackClick}
        testId='tyr-other-tables-back'
      />
      <div className={styles.list}>
        {error && (
          <div className={styles.empty} role='alert' data-testid='tyr-other-tables-error'>
            <div>{error}</div>
            <Button onClick={onRetryClick} testId='tyr-other-tables-retry'>
              {loc._t('Retry')}
            </Button>
          </div>
        )}
        {!error && tables.length === 0 && (
          <div className={styles.empty} data-testid='tyr-other-tables-empty'>
            {loc._t('No tables are playing right now')}
          </div>
        )}
        {!error &&
          tables.map((table) => (
            <ActionButton
              key={table.sessionHash}
              data-testid={`tyr-other-tables-table-${table.sessionHash}`}
              className={styles.table}
              onClick={() => onTableClick(table.sessionHash)}
            >
              <div className={styles.wind}>{roundsMap[table.currentRoundIndex]}</div>
              <div className={styles.playersList}>
                {table.players.map((player, idx) => (
                  <div key={player.id} className={styles.listItem}>
                    <Player
                      {...player}
                      playerName={`${player.playerName ?? player.title}: ${table.scores[idx].score}`}
                      size='md'
                    />
                  </div>
                ))}
              </div>
            </ActionButton>
          ))}
      </div>
    </div>
  );
};
