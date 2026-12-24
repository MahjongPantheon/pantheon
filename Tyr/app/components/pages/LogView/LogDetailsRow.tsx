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

import { FC, Fragment, useContext } from 'react';
import { i18n } from '../../i18n';
import { getRoundDescription } from '../../../store/selectors/round';
import styles from './LogView.module.css';
import { IRoundOverviewInfo } from '../../../helpers/interfaces';

export const LogDetailsRow: FC<IRoundOverviewInfo> = (props: IRoundOverviewInfo) => {
  const loc = useContext(i18n);
  const description = getRoundDescription(props, loc);
  const length = description.length;

  return (
    <div className={styles.details}>
      {description.map((line, i) => (
        <Fragment key={i}>
          {line}
          {i !== length - 1 && <br />}
        </Fragment>
      ))}
    </div>
  );
};
