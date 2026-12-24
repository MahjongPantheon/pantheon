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

import { RegisteredPlayer } from 'tsclients/proto/atoms.pb';

import { ChangeEvent, useContext, useState } from 'react';
import { Button } from '../../base/Button/Button';
import { TextField } from '../../base/TextField/TextField';
import { i18n } from '../../i18n';
import BackIcon from '../../../img/icons/arrow-left.svg?react';
import styles from './PlayersSearch.module.css';
import { SelectList } from '../../base/SelectList/SelectList';
import { Player } from '../../base/Player/Player';

type IProps = {
  users: RegisteredPlayer[];
  onUserClick: (user: RegisteredPlayer) => void;
  onBackClick: () => void;
};

export const PlayersSearch = (props: IProps) => {
  const { onUserClick, onBackClick } = props;
  const loc = useContext(i18n);
  const [foundUsers, setFoundUsers] = useState(props.users);

  const onSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newUsers = props.users.filter((user) => {
      return user.title.toLocaleLowerCase().includes(e.currentTarget.value.toLocaleLowerCase());
    });
    setFoundUsers(newUsers);
  };

  const onSelect = (selection: number) => {
    const foundUser = foundUsers.find((u) => u.id === selection);
    if (foundUser) {
      onUserClick(foundUser);
    }
  };

  return (
    <div className={styles.wrapper} data-testid='tyr-player-search'>
      <div className={styles.topBar}>
        <Button
          variant='light'
          icon={<BackIcon />}
          size='lg'
          onClick={onBackClick}
          testId='tyr-player-search-back'
        />
        <TextField
          testId='tyr-player-search-query'
          type='text'
          variant='underline'
          size='fullwidth'
          placeholder={loc._t('find player...')}
          onChange={onSearchChange}
        />
      </div>
      <div className={styles.content}>
        <SelectList
          testIdPrefix='tyr-player-search-result'
          items={foundUsers
            .filter((u) => u.title !== '')
            .map((p) => ({
              id: p.id,
              label: <Player {...p} size='lg' />,
            }))}
          currentSelection={0}
          onSelect={onSelect}
        />
      </div>
    </div>
  );
};
