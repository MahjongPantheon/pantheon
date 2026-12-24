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

import type { PersonsUpdatePersonalInfoPayload } from 'tsclients/proto/frey.pb';
import { randomUUID } from 'node:crypto';
import { ActionNotAllowedError, DataMalformedError, ExistsError } from '../../helpers/errors';
import { createUser, getAdminCreds, makeFreyClient, makeUniqueEmail } from '../helpers';

describe('Online nicknames', () => {
  const frey = makeFreyClient();
  const uniqueNickname = () => randomUUID().replaceAll('-', '').slice(0, 12);
  const profile = (id: number, nickname?: string): PersonsUpdatePersonalInfoPayload => ({
    id,
    nickname,
    title: 'Test Account',
    email: 'unused@test.com',
    country: '',
    city: '',
    phone: '',
    tenhouId: '',
    hasAvatar: false,
    avatarData: '',
  });
  const asUser = (user: { personId: number; authToken: string }) => ({
    headers: {
      'x-current-person-id': String(user.personId),
      'x-auth-token': user.authToken,
    },
  });
  const read = async (id: number) => (await frey.GetPersonalInfo({ ids: [id] })).people[0];

  it('trims and publishes a nickname separately from the profile name, preserving omitted updates', async () => {
    const user = await createUser(frey, makeUniqueEmail());
    const nickname = uniqueNickname();
    // Populate the cache before updating it.
    expect((await read(user.personId)).nickname).toBeUndefined();
    await frey.UpdatePersonalInfo(profile(user.personId, ` ${nickname} `), asUser(user));
    await frey.UpdatePersonalInfo(profile(user.personId), asUser(user));
    expect(await read(user.personId)).toMatchObject({ nickname, title: 'Test Account' });
  });

  it('rejects taken nicknames regardless of case and lets an owner change capitalization', async () => {
    const first = await createUser(frey, makeUniqueEmail());
    const second = await createUser(frey, makeUniqueEmail());
    const nickname = 'a' + uniqueNickname().slice(1);
    await frey.UpdatePersonalInfo(profile(first.personId, nickname), asUser(first));
    await frey.UpdatePersonalInfo(profile(first.personId, nickname.toUpperCase()), asUser(first));
    await expect(
      frey.UpdatePersonalInfo(profile(second.personId, ` ${nickname} `), asUser(second))
    ).rejects.toEqual(new ExistsError('Nickname is already taken'));
    expect((await read(first.personId)).nickname).toBe(nickname.toUpperCase());
    expect((await read(second.personId)).nickname).toBeUndefined();
  });

  it('normalizes equivalent Unicode spellings before checking uniqueness', async () => {
    const first = await createUser(frey, makeUniqueEmail());
    const second = await createUser(frey, makeUniqueEmail());
    await frey.UpdatePersonalInfo(profile(first.personId, 'é'.repeat(12)), asUser(first));
    await expect(
      frey.UpdatePersonalInfo(profile(second.personId, 'e\u0301'.repeat(12)), asUser(second))
    ).rejects.toEqual(new ExistsError('Nickname is already taken'));
  });

  it.each(['abcdefghijkl', 'абвгдежзийкл', '一二三四五六七八九十百千', '😀'.repeat(12)])(
    'accepts twelve Unicode characters: %s',
    async (nickname) => {
      const user = await createUser(frey, makeUniqueEmail());
      await frey.UpdatePersonalInfo(profile(user.personId, nickname), asUser(user));
      expect((await read(user.personId)).nickname).toBe(nickname);
    }
  );

  it.each(['a'.repeat(13), 'я'.repeat(13), '界'.repeat(13), '😀'.repeat(13), 'a\nb'])(
    'rejects oversized or control-character nicknames: %s',
    async (nickname) => {
      const user = await createUser(frey, makeUniqueEmail());
      await expect(
        frey.UpdatePersonalInfo(profile(user.personId, nickname), asUser(user))
      ).rejects.toEqual(
        new DataMalformedError('Nickname must be at most 12 characters without control characters')
      );
      expect((await read(user.personId)).nickname).toBeUndefined();
    }
  );

  it('allows everyone to use NoName or clear their nickname and releases the previous name', async () => {
    const first = await createUser(frey, makeUniqueEmail());
    const second = await createUser(frey, makeUniqueEmail());
    const nickname = uniqueNickname();
    await frey.UpdatePersonalInfo(profile(first.personId, nickname), asUser(first));
    for (const value of ['', '   ', 'NoName', 'noname', ' NONAME ']) {
      await frey.UpdatePersonalInfo(profile(first.personId, value), asUser(first));
      await frey.UpdatePersonalInfo(profile(second.personId, value), asUser(second));
      expect((await read(first.personId)).nickname).toBeUndefined();
      expect((await read(second.personId)).nickname).toBeUndefined();
    }
    await frey.UpdatePersonalInfo(profile(second.personId, nickname), asUser(second));
    expect((await read(second.personId)).nickname).toBe(nickname);
  });

  it('enforces uniqueness when two users claim the same nickname concurrently', async () => {
    const users = await Promise.all([1, 2].map(() => createUser(frey, makeUniqueEmail())));
    const nickname = uniqueNickname();
    const outcomes = await Promise.allSettled(
      users.map((user) => frey.UpdatePersonalInfo(profile(user.personId, nickname), asUser(user)))
    );
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.find((outcome) => outcome.status === 'rejected')).toMatchObject({
      reason: new ExistsError('Nickname is already taken'),
    });
  });

  it('also validates nickname uniqueness and length when creating an account', async () => {
    const admin = await getAdminCreds();
    const nickname = 'a' + uniqueNickname().slice(1);
    const create = (value: string) =>
      frey.CreateAccount(
        {
          email: makeUniqueEmail(),
          password: '123456',
          title: 'Test Account',
          country: '',
          city: '',
          phone: '',
          tenhouId: '',
          nickname: value,
        },
        asUser({ personId: admin.id, authToken: admin.hash })
      );
    const first = await create(nickname);
    expect((await read(first.personId)).nickname).toBe(nickname);
    await expect(create(nickname.toUpperCase())).rejects.toEqual(
      new ExistsError('Nickname is already taken')
    );
    await expect(create('界'.repeat(13))).rejects.toEqual(
      new DataMalformedError('Nickname must be at most 12 characters without control characters')
    );
    await create('NoName');
    await create('NoName');
  });

  it('requires ownership or authenticated superadmin access to edit a nickname', async () => {
    const user = await createUser(frey, makeUniqueEmail());
    const other = await createUser(frey, makeUniqueEmail());
    const nickname = uniqueNickname();
    await expect(
      frey.UpdatePersonalInfo(profile(user.personId, nickname), asUser(other))
    ).rejects.toEqual(new ActionNotAllowedError('This action is not allowed'));
    const admin = await getAdminCreds();
    await frey.UpdatePersonalInfo(
      profile(user.personId, nickname),
      asUser({ personId: admin.id, authToken: admin.hash })
    );
    expect((await read(user.personId)).nickname).toBe(nickname);
    await frey.DepersonalizeAccount({}, asUser(user));
    expect((await read(user.personId)).nickname).toBeUndefined();
    await frey.UpdatePersonalInfo(profile(other.personId, nickname), asUser(other));
  });
});
