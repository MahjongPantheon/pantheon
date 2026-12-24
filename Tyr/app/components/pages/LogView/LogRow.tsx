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
import { ReactNode, useCallback } from 'react';

import { LogCell } from './LogCell';
import styles from './LogView.module.css';
import { IRoundResult, PlayerDescriptor } from '../../../helpers/interfaces';

type LogRowProps = IRoundResult & {
  index: number;
  players: PlayerDescriptor[];
  selectRound: (index: number) => void;
  children: ReactNode;
};

export const LogRow = (props: LogRowProps) => {
  const { players, index, selectRound, round, scoresDelta, scores, children } = props;

  const onRoundClick = useCallback(() => {
    selectRound(index);
  }, [index, selectRound]);

  return (
    <ActionButton
      className={styles.logRowContainer}
      onClick={onRoundClick}
      data-testid={`tyr-game-log-round-${index}`}
    >
      <div className={styles.logRow}>
        <div className={styles.roundCell}>{round}</div>
        {players.map((player) => (
          <LogCell
            key={player.id}
            delta={scoresDelta.find((r) => r.playerId === player.id)?.score ?? 0}
            score={scores.find((r) => r.playerId === player.id)?.score ?? 0}
          />
        ))}
      </div>
      {children}
    </ActionButton>
  );
};
