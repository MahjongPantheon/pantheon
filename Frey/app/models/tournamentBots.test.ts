import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { getTournamentBotPlayers } from './tournamentBots';
import { authorize, requestResetPassword } from './auth';

it('provides three stable bot identities internally, without login or password recovery', async () => {
  const db = createDbConstructor(true)();
  const redisClient = new RedisClientMock();
  const context: Context = {
    db,
    redisClient,
    locale: 'en',
    personId: null,
    authToken: null,
    currentEventId: null,
    isInternalQuery: true,
  };
  try {
    const bots = await getTournamentBotPlayers(context);
    expect(bots.personIds).toHaveLength(3);
    expect(new Set(bots.personIds).size).toBe(3);
    expect(await getTournamentBotPlayers(context)).toEqual(bots);
    await expect(
      getTournamentBotPlayers({ ...context, isInternalQuery: false })
    ).rejects.toMatchObject({ code: 'permission_denied' });
    const people = await db
      .selectFrom('person')
      .selectAll()
      .where('id', 'in', bots.personIds)
      .execute();
    for (const person of people) {
      expect(person.disabled).toBe(1);
      expect(person.auth_hash).toBe('');
      await expect(authorize(db, { email: person.email, password: '' })).rejects.toMatchObject({
        code: 'invalid_argument',
      });
      await expect(
        requestResetPassword(db, redisClient, { email: person.email })
      ).rejects.toMatchObject({ code: 'not_found' });
    }
  } finally {
    await db.destroy();
  }
});
