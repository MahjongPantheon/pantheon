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

import styles from './ScrollableSwitch.module.css';
import { MouseEvent, ReactElement, useEffect, useRef } from 'react';
import { ActionButton } from '../ActionButton/ActionButton';
import clsx from 'classnames';

type IProps = {
  options: Array<{
    id: string;
    label: string | ReactElement;
    ariaLabel?: string;
    selected?: boolean;
    onSelect: () => void;
    testId?: string;
  }>;
};

export const ScrollableSwitch = ({ options }: IProps) => {
  const selectedRef = useRef<HTMLButtonElement>(null);
  const selectedId = options.find((option) => option.selected)?.id;
  const drag = useRef({ startX: 0, scrollLeft: 0, isDown: false, moved: false });

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId]);

  function mouseIsDown(e: MouseEvent<HTMLDivElement>) {
    drag.current = {
      isDown: true,
      moved: false,
      startX: e.pageX,
      scrollLeft: e.currentTarget.scrollLeft,
    };
  }
  function mouseLeave() {
    drag.current.isDown = false;
  }
  function mouseMove(e: MouseEvent<HTMLDivElement>) {
    if (drag.current.isDown) {
      const distance = e.pageX - drag.current.startX;
      if (Math.abs(distance) > 10) drag.current.moved = true;
      e.currentTarget.scrollLeft = drag.current.scrollLeft - distance;
    }
  }

  return (
    <div className={styles.wrapper}>
      <div
        className={styles.switchWrapper}
        onMouseDown={mouseIsDown}
        onMouseUp={mouseLeave}
        onMouseLeave={mouseLeave}
        onMouseMove={mouseMove}
      >
        {options.map(({ id, label, ariaLabel, onSelect, selected, testId }) => (
          <ActionButton
            key={id}
            ref={selected ? selectedRef : undefined}
            className={clsx(styles.option, selected && styles.optionSelected)}
            aria-label={ariaLabel}
            aria-pressed={!!selected}
            onClick={(event) => {
              if (event.detail === 0 || !drag.current.moved) onSelect();
            }}
            data-testid={testId}
          >
            {label}
          </ActionButton>
        ))}
      </div>
    </div>
  );
};
