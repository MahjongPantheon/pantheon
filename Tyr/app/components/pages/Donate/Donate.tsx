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

import donate from '../../../img/donate.jpg';

import { Button } from '../../base/Button/Button';
import BackIcon from '../../../img/icons/arrow-left.svg?react';
import styles from './Donate.module.css';

export const Donate = ({
  onBackClick,
  onDonateClick,
}: {
  onBackClick: () => void;
  onDonateClick: () => void;
}) => {
  return (
    <div className={styles.wrapper} data-testid='tyr-donate'>
      <div className={styles.content}>
        <Button
          variant='light'
          icon={<BackIcon />}
          size='lg'
          onClick={onBackClick}
          testId='tyr-donate-back'
        />
        <div className={styles.meme}>
          <img src={donate} alt='' />
        </div>
        <div className={styles.disclaimer}>
          Пантеон существует на голом энтузиазме, но разработчики никогда не откажутся от
          дополнительных средств на его содержание :)
        </div>
        <Button variant='primary' size='fullwidth' onClick={onDonateClick} testId='tyr-donate-open'>
          Внести свою копеечку
        </Button>
      </div>
    </div>
  );
};
