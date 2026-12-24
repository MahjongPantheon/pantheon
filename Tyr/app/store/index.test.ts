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

import { Store } from './index';
import { I18nService } from '../services/i18n';
import { Storage } from '../../../Common/storage';
import { StorageStrategyServer } from '../../../Common/storageStrategyServer';
import { SETTINGS_SAVE_THEME } from './actions/interfaces';

// This store test exercises Redux identity without making RPC calls.
vi.mock('../services/riichiApiTwirp', () => ({ RiichiApiTwirpService: vi.fn() }));

it('exposes one dispatch reference across reads and store updates', () => {
  vi.useFakeTimers();
  try {
    const storage = new Storage();
    storage.setStrategy(new StorageStrategyServer());
    const store = new Store(new I18nService(storage), storage);
    const dispatch = store.dispatch;
    expect(store.dispatch).toBe(dispatch);
    const update = vi.fn();
    store.subscribe(update);
    dispatch({ type: SETTINGS_SAVE_THEME, payload: 'night' });
    expect(update).toHaveBeenCalled();
    expect(store.redux.getState().settings.currentTheme).toBe('night');
    expect(store.dispatch).toBe(dispatch);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
  }
});
