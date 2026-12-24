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

import {
  QuickAuthorize,
  GetEventAdmins,
  GetSuperadminFlag,
  GetPersonalInfo,
} from 'tsclients/proto/frey.pb';
import { ClientConfiguration, TwirpError } from 'twirpscript';
import { IFreyClient } from './IFreyClient';

export class FreyClient implements IFreyClient {
  private readonly _clientConfFrey: ClientConfiguration = {
    prefix: '/v2',
  };

  constructor(env: Record<string, string>) {
    this._clientConfFrey.baseURL = env.FREY_URL;
    this._clientConfFrey.rpcTransport = (url, opts) => {
      return fetch(url, {
        ...opts,
      }).then((resp) => {
        if (!resp.ok) {
          return (resp.json() as Promise<TwirpError>).then((err) => {
            // Twirp server error handling
            if (err.code && err.code === 'internal' && err.meta && err.meta.cause) {
              fetch(env.HUGIN_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  source: 'Njord [twirp]',
                  error: `From: Njord server | RequestURL: ${url} | Details: ${err.meta.cause}`,
                }),
              });
              throw new Error(err.meta.cause);
            }
            return resp;
          });
        }
        return resp;
      });
    };
  }

  authorize(personId: number, authToken: string) {
    return QuickAuthorize({ personId, authToken }, this._clientConfFrey).then((v) => v.authSuccess);
  }

  private moderationConfiguration(): ClientConfiguration {
    return {
      ...this._clientConfFrey,
      rpcTransport: (url, options) =>
        fetch(url, { ...options, signal: AbortSignal.timeout(10000) }),
    };
  }

  async canModerateEvent(personId: number, eventId: number) {
    const configuration = this.moderationConfiguration();
    const [admins, superadmin] = await Promise.all([
      GetEventAdmins({ eventId }, configuration),
      GetSuperadminFlag({ personId }, configuration),
    ]);
    return superadmin.isAdmin || admins.admins.some((admin) => admin.personId === personId);
  }

  async lobbyPlayerNames(ids: number[]) {
    const players: Array<{ id: number; name: string }> = [];
    for (let start = 0; start < ids.length; start += 250) {
      const { people } = await GetPersonalInfo(
        { ids: ids.slice(start, start + 250) },
        this.moderationConfiguration()
      );
      players.push(
        ...people.map((person) => ({
          id: person.id,
          name: person.nickname?.length ? person.nickname : 'NoName',
        }))
      );
    }
    return players;
  }
}
