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

import type { ClientConfiguration } from 'twirpscript';
import { ApiService } from './api';

vi.mock('tsclients/proto/mimir.pb', () => ({}));
vi.mock('tsclients/proto/hugin.pb', () => ({}));
vi.mock('tsclients/proto/frey.pb', async () => {
  const { JSONrequest } = await import('twirpscript');
  return {
    UpdatePersonalInfo: (payload: object, config: ClientConfiguration) =>
      JSONrequest('/common.Frey/UpdatePersonalInfo', JSON.stringify(payload), config),
  };
});

afterEach(() => vi.unstubAllGlobals());

it('rejects a Frey error with its Twirp code and message', async () => {
  const body = { code: 'already_exists', msg: 'Ronin ID is already taken' };
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 409 }))
  );
  const api = new ApiService();
  api.setCredentials(7, 'token');

  await expect(
    api.updatePersonalInfo(7, 'Alice', 'DE', '', 'a@b.test', '', '', false, '', '', -1, -1, 'ronin')
  ).rejects.toMatchObject(body);
});
