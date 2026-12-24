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

import { PlayerPointsMode } from '../../../helpers/enums';
import RiichiBigIcon from '../../../img/icons/riichi-big.svg?react';
import styles from './PlayerPoints.module.css';
import clsx from 'classnames';

export type IProps = {
  gotRiichiFromTable?: number;
  showInlineRiichi?: boolean;
  points?: number | string;
  pointsMode?: PlayerPointsMode;
  penaltyPoints?: number;
  upsideDown?: boolean;
  testId?: string;
};

export const PlayerPoints = (props: IProps) => {
  const pointsClasses = {
    [PlayerPointsMode.ACTIVE]: styles.pointsActive,
    [PlayerPointsMode.IDLE]: styles.pointsIdle,
    [PlayerPointsMode.NEGATIVE]: styles.pointsNegative,
    [PlayerPointsMode.POSITIVE]: styles.pointsPositive,
  };

  return (
    <div
      className={styles.wrapper}
      style={props.upsideDown ? { transform: 'rotate(180deg)' } : undefined}
    >
      <div
        className={clsx(styles.points, pointsClasses[props.pointsMode ?? PlayerPointsMode.IDLE])}
        data-testid={props.testId}
      >
        {props.points}
      </div>
      {props.showInlineRiichi && <RiichiBigIcon className={styles.inlineRiichi} />}
      {!!props.gotRiichiFromTable && (
        <>
          <div className={styles.riichiWithLabel}>
            <span>+{props.gotRiichiFromTable} ×</span>
            <RiichiBigIcon className={styles.inlineRiichi} />
          </div>
        </>
      )}
      {!!props.penaltyPoints && (
        <div className={styles.penalty}>{`${props.penaltyPoints / 1000}k`}</div>
      )}
    </div>
  );
};
