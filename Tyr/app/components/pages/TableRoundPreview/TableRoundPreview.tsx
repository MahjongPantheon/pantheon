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

import { FourSidedScreen } from '../../base/FourSidedScreen/FourSidedScreen';
import { PlayerPlace, IProps as PlayerProps } from '../../base/PlayerPlace/PlayerPlace';
import { ResultArrows } from '../../base/ResultArrows/ResultArrows';
import { ResultArrowsProps } from '../../base/ResultArrows/ResultArrowsProps';
import { useState } from 'react';
import { Button } from '../../base/Button/Button';
import { BottomPanel } from '../../base/BottomPanel/BottomPanel';

import BackIcon from '../../../img/icons/arrow-left.svg?react';
import CheckIcon from '../../../img/icons/check.svg?react';
import styles from './TableRoundPreview.module.css';

export type IProps = {
  toimen: PlayerProps;
  kamicha: PlayerProps;
  shimocha: PlayerProps;
  self: PlayerProps;
  results: Omit<ResultArrowsProps, 'width' | 'height'>;
  onSubmit: () => void;
  onClickBack: () => void;
  topRowUpsideDown?: boolean;
  bottomPanelText?: string;
};

export const TableRoundPreview = (props: IProps) => {
  const [centerDims, setCenterDims] = useState({ width: 0, height: 0 });

  return (
    <div className={styles.wrapper} data-testid='tyr-round-preview'>
      <div className={styles.table}>
        <FourSidedScreen
          sideUp={
            <PlayerPlace
              upsideDown={props.topRowUpsideDown}
              {...props.toimen}
              testIdPrefix='tyr-preview-player-toimen'
            />
          }
          sideLeft={<PlayerPlace {...props.kamicha} testIdPrefix='tyr-preview-player-kamicha' />}
          sideDown={<PlayerPlace {...props.self} testIdPrefix='tyr-preview-player-self' />}
          sideRight={<PlayerPlace {...props.shimocha} testIdPrefix='tyr-preview-player-shimocha' />}
          center={<ResultArrows {...centerDims} arrows={props.results.arrows} />}
          onDimensionChange={setCenterDims}
        />
      </div>
      <BottomPanel>
        <Button
          variant='light'
          icon={<BackIcon />}
          size='lg'
          onClick={props.onClickBack}
          testId='tyr-round-preview-back'
        />
        <div className={styles.outcomeTitle}>{props.bottomPanelText}</div>
        <Button
          variant='light'
          icon={<CheckIcon />}
          size='lg'
          onClick={props.onSubmit}
          testId='tyr-round-preview-submit'
        />
      </BottomPanel>
    </div>
  );
};
