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

import { i18n } from '../app/components/i18n';
import { StorageStrategyClient } from '../../Common/storageStrategyClient';
import { Storage } from '../../Common/storage';
import { I18nService } from '../app/services/i18n';
import { PropsWithChildren } from 'react';
import themes from '../app/components/themes.module.css';

const storageStrategy = new StorageStrategyClient('');
const storage = new Storage();
storage.setStrategy(storageStrategy);
const i18nService = new I18nService(storage);

const I18nProviderMock = ({ children }: PropsWithChildren) => {
  i18nService.init(
    () => {},
    (err) => console.error(err)
  );
  return <i18n.Provider value={i18nService}>{children}</i18n.Provider>;
};

export const PageDecorator = (Story: any) => (
  <I18nProviderMock>
    <div className={themes.themeDay}>
      <Story />
    </div>
  </I18nProviderMock>
);
