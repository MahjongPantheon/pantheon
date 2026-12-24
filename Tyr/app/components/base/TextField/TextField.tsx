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

import styles from './TextField.module.css';
import clsx from 'classnames';
import { ChangeEvent, useCallback, useState } from 'react';

export const TextField = ({
  initialValue,
  placeholder,
  type,
  variant,
  size,
  onChange,
  testId,
}: {
  initialValue?: string;
  placeholder?: string;
  type?: 'text' | 'password';
  variant?: 'underline' | 'contained';
  size?: 'sm' | 'md' | 'lg' | 'fullwidth';
  testId?: string;
  onChange?:
    | ((e: ChangeEvent<HTMLInputElement>) => boolean)
    | ((e: ChangeEvent<HTMLInputElement>) => void);
}) => {
  const [currentValue, setCurrentValue] = useState(initialValue ?? '');

  variant ??= 'contained';
  size ??= 'md';
  placeholder ??= '';

  const classes = [
    variant === 'underline' ? styles.textFieldUnderline : null,
    variant === 'contained' ? styles.textFieldContained : null,

    size === 'sm' ? styles.textFieldSmall : null,
    size === 'md' ? styles.textFieldMedium : null,
    size === 'lg' ? styles.textFieldLarge : null,
    size === 'fullwidth' ? styles.textFieldFullWidth : null,
  ];

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      setCurrentValue(e.currentTarget.value);
      return onChange?.(e);
    },
    [setCurrentValue, onChange]
  );

  return (
    <input
      data-testid={testId}
      type={type}
      placeholder={placeholder}
      value={currentValue}
      className={clsx(styles.textFieldBase, ...classes)}
      onChange={handleChange}
    />
  );
};
