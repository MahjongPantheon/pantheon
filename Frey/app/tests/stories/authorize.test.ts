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

import { InvalidInputError, NotFoundError } from '../../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../helpers';

describe('Authorize', () => {
  const frey = makeFreyClient();

  it('should not authorize user with wrong password', async () => {
    const email = makeUniqueEmail();
    await createUser(frey, email);
    return expect(
      frey.Authorize({
        email,
        password: 'wrong_password',
      })
    ).rejects.toEqual(new InvalidInputError('Password check failed'));
  });

  it('should not authorize non-existing user', async () => {
    const email = makeUniqueEmail();
    return expect(
      frey.Authorize({
        email,
        password: 'wrong_password',
      })
    ).rejects.toEqual(new NotFoundError('Person not found in database'));
  });

  it('should authorize using client hash', async () => {
    const email = makeUniqueEmail();
    const authData = await createUser(frey, email);
    return expect(
      frey.QuickAuthorize({ personId: authData.personId, authToken: authData.authToken })
    ).resolves.toEqual({ authSuccess: true });
  });

  it('should not authorize using unknown hash', async () => {
    return expect(frey.QuickAuthorize({ personId: 1, authToken: '123456' })).rejects.toEqual(
      new InvalidInputError('Password check failed')
    );
  });

  it('should not authorize unknown user', async () => {
    return expect(frey.QuickAuthorize({ personId: 100500, authToken: '123456' })).rejects.toEqual(
      new NotFoundError('Person is not known to the system')
    );
  });
});
