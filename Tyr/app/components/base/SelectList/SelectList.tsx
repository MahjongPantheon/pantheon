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

import { ActionButton } from '../ActionButton/ActionButton';
import styles from './SelectList.module.css';
import { ReactElement } from 'react';
import clsx from 'classnames';

type IProps = {
  items: Array<{
    id: number;
    label: string | ReactElement;
  }>;
  currentSelection: number;
  onSelect: (selection: number) => void;
  testIdPrefix?: string;
};

export const SelectList = ({ items, currentSelection, onSelect, testIdPrefix }: IProps) => {
  return (
    <div className={styles.wrapper}>
      {items.map((item) => (
        <ActionButton
          key={item.id}
          aria-pressed={currentSelection === item.id}
          data-testid={testIdPrefix ? `${testIdPrefix}-${item.id}` : undefined}
          className={clsx(styles.listItem, currentSelection === item.id ? styles.selected : null)}
          onClick={() => onSelect(item.id)}
        >
          {item.label}
        </ActionButton>
      ))}
    </div>
  );
};
