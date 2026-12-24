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

import { GetEventAdmins, GetSuperadminFlag, GetPersonalInfo } from 'tsclients/proto/frey.pb';
import { FreyClient } from './FreyClient';
import { PersonEx } from 'tsclients/proto/atoms.pb';
vi.mock('tsclients/proto/frey.pb', () => ({
  QuickAuthorize: vi.fn(),
  GetEventAdmins: vi.fn(),
  GetSuperadminFlag: vi.fn(),
  GetPersonalInfo: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());

it('checks the actual event administrator or superadmin, with no cross-event privilege reuse', async () => {
  const frey = new FreyClient({ FREY_URL: 'http://frey.test' });
  vi.mocked(GetEventAdmins).mockResolvedValue({
    admins: [{ personId: 1, ruleId: 1, personName: 'Admin', hasAvatar: false, lastUpdate: '' }],
  });
  vi.mocked(GetSuperadminFlag).mockResolvedValue({ isAdmin: false });
  expect(await frey.canModerateEvent(1, 99)).toBe(true);
  expect(await frey.canModerateEvent(2, 99)).toBe(false);
  vi.mocked(GetEventAdmins).mockResolvedValue({ admins: [] });
  expect(await frey.canModerateEvent(1, 100)).toBe(false);
  vi.mocked(GetSuperadminFlag).mockResolvedValue({ isAdmin: true });
  expect(await frey.canModerateEvent(2, 100)).toBe(true);
});

it('requests bounded public name batches and never substitutes offline names or private profile data', async () => {
  const frey = new FreyClient({ FREY_URL: 'http://frey.test' });
  vi.mocked(GetPersonalInfo)
    .mockResolvedValueOnce({
      people: [
        PersonEx.initialize({
          id: 1,
          nickname: '桃',
          title: 'Private offline name',
          email: 'private@example.test',
        }),
        PersonEx.initialize({ id: 2, nickname: '', title: 'Another offline name' }),
      ],
    })
    .mockResolvedValueOnce({ people: [] });
  expect(await frey.lobbyPlayerNames(Array.from({ length: 251 }, (_, i) => i + 1))).toEqual([
    { id: 1, name: '桃' },
    { id: 2, name: 'NoName' },
  ]);
  expect(vi.mocked(GetPersonalInfo).mock.calls.map(([payload]) => payload.ids.length)).toEqual([
    250, 1,
  ]);
});
