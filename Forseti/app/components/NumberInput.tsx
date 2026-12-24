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

import {
  NumberInput as MantineNumberInput,
  NumberInputProps as MantineNumberInputProps,
} from '@mantine/core';
import { forwardRef, useState } from 'react';

type NumericValue = number | '';
type NumberInputProps = Omit<MantineNumberInputProps, 'value' | 'defaultValue' | 'onChange'> & {
  value?: NumericValue;
  defaultValue?: NumericValue;
  onChange?: (value: NumericValue) => void;
};

function numericValue(value: number | string): NumericValue {
  if (value === '' || value === '-') {
    return '';
  }
  const number = Number(value);
  return Number.isFinite(number) ? Number(number.toFixed(0)) : '';
}

// Keep v6's numeric form values and integer precision while allowing an unfinished
// minus sign in the displayed input. Modern Mantine exposes these drafts as strings.
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, defaultValue, onChange, onBlur, ...props }, ref) => {
    const [draft, setDraft] = useState<number | string>(value ?? defaultValue ?? '');
    const [previousValue, setPreviousValue] = useState(value);

    if (value !== undefined && value !== previousValue) {
      setPreviousValue(value);
      if (value !== numericValue(draft)) {
        setDraft(value);
      }
    }

    return (
      <MantineNumberInput
        ref={ref}
        startValue={props.min ?? 0}
        {...props}
        value={draft}
        onChange={(next) => {
          const number = numericValue(next);
          setDraft(next);
          setPreviousValue(number);
          onChange?.(number);
        }}
        onBlur={(event) => {
          const number = numericValue(draft);
          const next =
            number === '' || props.clampBehavior === 'none'
              ? number
              : Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, number));
          setDraft(next);
          setPreviousValue(next);
          if (next !== number) {
            onChange?.(next);
          }
          onBlur?.(event);
        }}
      />
    );
  }
);
