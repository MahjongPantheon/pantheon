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

import acceptLanguage from 'accept-language';
import { IncomingHttpHeaders } from 'http';
import { Storage } from '../../../Common/storage';
import { StorageStrategyServer } from '../../../Common/storageStrategyServer';
import { ConfigService } from './Config';

acceptLanguage.languages(['en-US', 'de-DE', 'ru-RU']);

export class MetaService {
  protected _storage: Storage;
  protected _strategy: StorageStrategyServer;

  constructor(
    protected headers: IncomingHttpHeaders,
    protected config: ConfigService
  ) {
    this._storage = new Storage();
    this._strategy = new StorageStrategyServer();
    this._strategy.fill(this.parseCookies(headers.cookie));
    this._storage.setStrategy(this._strategy);
  }

  get locale() {
    return (
      this._storage.getLang() ??
      acceptLanguage.get((this.headers['Accept-Language'.toLowerCase()] as string) ?? 'en-US') ??
      'en'
    );
  }

  get authToken() {
    return (
      this.headers['X-Auth-Token'.toLowerCase()]?.toString() ?? this._storage.getAuthToken() ?? null
    );
  }

  get personId() {
    return (
      (parseInt(this.headers['X-Current-Person-Id'.toLowerCase()]?.toString() ?? '') || null) ??
      this._storage.getPersonId() ??
      null
    );
  }

  get currentEventId() {
    return (
      (parseInt(this.headers['X-Current-Event-Id'.toLowerCase()]?.toString() ?? '') || null) ??
      this._storage.getEventId() ??
      null
    );
  }

  get isInternalQuery() {
    return (
      !!this.config.internalQuerySecret &&
      this.headers['X-Internal-Query-Secret'.toLowerCase()]?.toString() ===
        this.config.internalQuerySecret
    );
  }

  parseCookies(cookieString = '') {
    const list: Record<string, string> = {};
    if (!cookieString) return list;

    cookieString.split(`;`).forEach(function (cookie) {
      const [_name, ...rest] = cookie.split('=');
      const name = _name?.trim();
      if (!name) return;
      const value = rest.join('=').trim();
      if (!value) return;
      list[name] = decodeURIComponent(value);
    });

    return list;
  }
}
