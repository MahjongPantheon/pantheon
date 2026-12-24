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

import { Button } from '../../base/Button/Button';
import BackIcon from '../../../img/icons/arrow-left.svg?react';
import styles from './Penalties.module.css';
import { useContext } from 'react';
import { i18n } from '../../i18n';
import clsx from 'classnames';
import { ErrorState } from '../../../store/interfaces';
import { Loader } from '../../base/Loader/Loader';

export const Penalties = ({
  onBackClick,
  penaltiesList,
  isLoading,
  error,
}: {
  onBackClick: () => void;
  // should be compatible with Penalty item from proto
  penaltiesList?: Array<{
    id: number;
    amount: number;
    reason?: string | null | undefined;
    isCancelled: boolean;
  }>;
  isLoading: boolean;
  error?: ErrorState;
}) => {
  const loc = useContext(i18n);

  if (isLoading) {
    return <Loader />;
  }

  if (error) {
    return (
      <div className={styles.wrapper} data-testid='tyr-penalties-error'>
        <Button
          variant='light'
          icon={<BackIcon />}
          size='lg'
          onClick={onBackClick}
          testId='tyr-penalties-error-back'
        />
        <div className={styles.heading}>
          {loc._t('Failed to load penalties. Connection issues?')}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper} data-testid='tyr-penalties'>
      <Button
        variant='light'
        icon={<BackIcon />}
        size='lg'
        onClick={onBackClick}
        testId='tyr-penalties-back'
      />
      <div className={styles.heading}>{loc._t('Your penalties in current event')}</div>
      <hr className={styles.separator} />
      <div className={styles.content}>
        {(penaltiesList?.length ?? 0) > 0 ? (
          penaltiesList?.map((p, idx) => (
            <div
              key={p.id}
              data-testid={`tyr-penalties-item-${idx}`}
              className={clsx(styles.item, p.isCancelled ? styles.itemCancelled : null)}
            >
              <b>{p.amount > 0 ? `-${p.amount}` : loc._t('Notice')}</b>
              <span>{p.reason}</span>
            </div>
          ))
        ) : (
          <div
            className={styles.item}
            style={{ textAlign: 'center', marginTop: '20px' }}
            data-testid='tyr-penalties-empty'
          >
            {loc._t("You don't have any penalties in this event 🎉")}
          </div>
        )}
      </div>
    </div>
  );
};
