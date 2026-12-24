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
import styles from './PopupMenuItem.module.css';
import { ReactElement } from 'react';
import clsx from 'classnames';

export const PopupMenuItem = ({
  variant,
  label,
  icon,
  rightIcon,
  onClick,
  testId,
}: {
  variant?: 'normal' | 'primary';
  label: string | ReactElement;
  icon?: ReactElement;
  rightIcon?: ReactElement;
  onClick?: () => void;
  testId?: string;
}) => {
  variant ??= 'normal';
  return (
    <ActionButton
      data-testid={testId}
      className={clsx(styles.menuItem, variant === 'primary' && styles.menuItemPrimary)}
      onClick={onClick}
    >
      {icon && <div className={styles.menuItemIcon}>{icon}</div>}
      {label}
      {rightIcon && <div className={styles.menuItemRightIcon}>{rightIcon}</div>}
    </ActionButton>
  );
};
