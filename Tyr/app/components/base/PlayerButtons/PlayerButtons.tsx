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

import { PlayerButtonMode } from '../../../helpers/enums';
import { Toggle } from '../Toggle/Toggle';
import IconPlus from '../../../img/icons/plus.svg?react';
import IconMinus from '../../../img/icons/minus.svg?react';
import IconDead from '../../../img/icons/dead.svg?react';
import RiichiBigIcon from '../../../img/icons/riichi-big.svg?react';
import clsx from 'classnames';
import styles from './PlayerButtons.module.css';

export type IProps = {
  winButton?: PlayerButtonMode;
  onWinButtonClick?: () => void;
  loseButton?: PlayerButtonMode;
  onLoseButtonClick?: () => void;
  riichiButton?: PlayerButtonMode;
  onRiichiButtonClick?: () => void;
  deadButton?: PlayerButtonMode;
  onDeadButtonClick?: () => void;
  rotateActionIcons?: 'cw' | 'ccw' | 'flip';
  testIdPrefix?: string;
};

export const PlayerButtons = (props: IProps) => {
  const actionStyles = [
    props.rotateActionIcons === 'cw' ? styles.rotateClockwise : null,
    props.rotateActionIcons === 'ccw' ? styles.rotateCounterClockwise : null,
  ];

  return (
    <div
      className={styles.wrapper}
      style={
        props.rotateActionIcons === 'flip'
          ? { transform: 'rotate(180deg)', flexDirection: 'column-reverse' }
          : undefined
      }
    >
      {!!props.riichiButton && (
        <RiichiBigIcon
          data-testid={props.testIdPrefix ? `${props.testIdPrefix}-riichi` : undefined}
          aria-disabled={props.riichiButton === PlayerButtonMode.DISABLE}
          onClick={
            props.riichiButton === PlayerButtonMode.DISABLE ? undefined : props.onRiichiButtonClick
          }
          className={clsx(
            styles.riichiButton,
            props.riichiButton === PlayerButtonMode.DISABLE ||
              props.riichiButton !== PlayerButtonMode.PRESSED
              ? styles.riichiInactive
              : null
          )}
        />
      )}
      <div
        className={clsx(
          styles.iconButtons,
          props.rotateActionIcons === 'cw' ? styles.buttonsReverse : null
        )}
      >
        {!!props.winButton && (
          <Toggle
            testId={props.testIdPrefix ? `${props.testIdPrefix}-win` : undefined}
            size='lg'
            disabled={props.winButton === PlayerButtonMode.DISABLE}
            selected={props.winButton === PlayerButtonMode.PRESSED}
            onChange={props.onWinButtonClick}
          >
            <IconPlus className={clsx(styles.actionIcon, ...actionStyles)} />
          </Toggle>
        )}
        {!!props.loseButton && (
          <Toggle
            testId={props.testIdPrefix ? `${props.testIdPrefix}-lose` : undefined}
            size='lg'
            disabled={props.loseButton === PlayerButtonMode.DISABLE}
            selected={props.loseButton === PlayerButtonMode.PRESSED}
            onChange={props.onLoseButtonClick}
          >
            <IconMinus className={clsx(styles.actionIcon, ...actionStyles)} />
          </Toggle>
        )}
        {!!props.deadButton && (
          <Toggle
            testId={props.testIdPrefix ? `${props.testIdPrefix}-dead` : undefined}
            size='lg'
            disabled={props.deadButton === PlayerButtonMode.DISABLE}
            selected={props.deadButton === PlayerButtonMode.PRESSED}
            onChange={props.onDeadButtonClick}
          >
            <IconDead className={clsx(styles.actionIcon, ...actionStyles)} />
          </Toggle>
        )}
      </div>
    </div>
  );
};
