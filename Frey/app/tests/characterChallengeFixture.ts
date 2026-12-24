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

import { randomUUID } from 'node:crypto';
import { createDbConstructor } from '../database/db';
import { env } from '../helpers/env';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { requestRegistration, approveRegistration, authorize } from '../models/auth';
import { getOnlineAccount } from '../models/onlineCoins';
import { transactOnlineTicket } from '../models/onlineCharacters';
import { startOnlineChallenge, finishOnlineChallenge } from '../models/onlineChallenges';
import type { Context } from '../context';

/** Container-only browser fixtures; excluded from production entry points/builds. */
async function main() {
  if (!env.development) throw new Error('Challenge fixtures require the development environment');
  const [operation, batch] = process.argv.slice(2);
  if (!/^[a-f0-9-]{36}$/.test(batch ?? '')) throw new Error('Provide a UUID fixture batch');
  const db = createDbConstructor()();
  const prefix = 'challenge-' + batch + '-';
  try {
    if (operation === 'cleanup') {
      await db
        .deleteFrom('person')
        .where('email', 'like', prefix + '%@test.com')
        .execute();
      return;
    }
    const accounts = [];
    for (const scenario of ['decline', 'forfeit', 'won']) {
      const email = prefix + scenario + '@test.com';
      const password = 'SomeStrongPassword123321';
      const pending = await requestRegistration(db, {
        email,
        password,
        title: 'Challenge fixture',
      });
      await approveRegistration(db, pending);
      const credentials = await authorize(db, { email, password });
      const context: Context = {
        db,
        ...credentials,
        locale: 'en',
        redisClient: new RedisClientMock(),
        currentEventId: null,
        isInternalQuery: false,
      };
      await getOnlineAccount(context);
      await db
        .updateTable('online_rating')
        .set({ coins: 1234, silver_tickets: 1, welcome_completed: true })
        .where('person_id', '=', credentials.personId)
        .execute();
      const result = await transactOnlineTicket(
        context,
        { type: 'SILVER', requestId: randomUUID() },
        'spend',
        () => 0
      );
      const challengeId = result.characterChallenge!.id;
      if (scenario === 'won') {
        const claim = { personId: credentials.personId, matchId: randomUUID(), challengeId };
        await startOnlineChallenge({ ...context, isInternalQuery: true }, claim);
        await finishOnlineChallenge(
          { ...context, isInternalQuery: true },
          {
            ...claim,
            playerScore: 30000,
            targetScore: 25000,
            forfeited: false,
          }
        );
      }
      accounts.push({
        scenario,
        email,
        password,
        personId: credentials.personId,
        challengeId,
        characterId: result.characterChallenge!.characterId,
      });
    }
    console.log('CHARACTER_CHALLENGE_FIXTURE ' + JSON.stringify(accounts));
  } finally {
    await db.destroy();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
