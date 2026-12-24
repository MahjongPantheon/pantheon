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

import { ReactElement, useEffect, useRef } from 'react';
import styles from './FourSidedScreen.module.css';

type IProps = {
  sideUp: ReactElement;
  sideLeft: ReactElement;
  sideDown: ReactElement;
  sideRight: ReactElement;
  center: ReactElement;
  onDimensionChange?: (center: { width: number; height: number }) => void;
};

export const FourSidedScreen = ({
  sideUp,
  sideLeft,
  sideDown,
  sideRight,
  center,
  onDimensionChange,
}: IProps) => {
  const refCenter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = refCenter.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      onDimensionChange?.({ width, height });
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [onDimensionChange]);

  return (
    <svg width='100%' height='100%' xmlns='http://www.w3.org/2000/svg'>
      <foreignObject
        id='center'
        className='node'
        x='50%'
        y='50%'
        width='60%'
        height='60%'
        style={{ overflow: 'visible' }}
      >
        <div ref={refCenter} className={styles.centerArea}>
          {center}
        </div>
      </foreignObject>
      <foreignObject
        id='top'
        className='node'
        x='50%'
        y='0'
        style={{ overflow: 'visible', height: '25%', width: '100%' }}
      >
        <div className={styles.topArea}>{sideUp}</div>
      </foreignObject>

      <foreignObject
        id='left'
        className='node'
        x='0%'
        y='50%'
        style={{ overflow: 'visible', height: '25vw', width: '100%' }}
      >
        <div className={styles.leftArea}>{sideLeft}</div>
      </foreignObject>

      <foreignObject
        id='right'
        className='node'
        x='100%'
        y='50%'
        style={{ overflow: 'visible', height: '25vw', width: '100%' }}
      >
        <div className={styles.rightArea}>{sideRight}</div>
      </foreignObject>

      <foreignObject
        id='bottom'
        className='node'
        x='50%'
        y='100%'
        style={{ overflow: 'visible', height: '25%', width: '100%' }}
      >
        <div className={styles.bottomArea}>{sideDown}</div>
      </foreignObject>
    </svg>
  );
};
