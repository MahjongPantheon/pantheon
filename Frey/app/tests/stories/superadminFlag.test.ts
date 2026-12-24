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

import { createUser, getAdminCreds, makeFreyClient, makeUniqueEmail } from '../helpers';

describe('Superadmin flag', () => {
  const frey = makeFreyClient();

  it('should get superadmin flag of regular user', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.GetSuperadminFlag({
        personId: authData.personId,
      })
    ).resolves.toMatchObject({ isAdmin: false });
  });

  it('should not get superadmin flag of non-existing user', async () => {
    return expect(
      frey.GetSuperadminFlag({
        personId: 100500,
      })
    ).resolves.toMatchObject({ isAdmin: false });
  });

  it('should get superadmin flag of superadmin user', async () => {
    const adminCreds = await getAdminCreds();
    return expect(
      frey.GetSuperadminFlag({
        personId: adminCreds.id,
      })
    ).resolves.toMatchObject({ isAdmin: true });
  });
});
