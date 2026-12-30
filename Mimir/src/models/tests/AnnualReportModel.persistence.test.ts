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

import { MikroORM } from '@mikro-orm/postgresql';
import { RoundOutcome, SessionStatus } from 'tsclients/proto/atoms.pb.js';
import config from '../../mikro-orm.config.js';
import { makeEvent } from '../../tests/eventFixtures.js';
import { Repository } from '../../services/Repository.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import { RoundEntity } from '../../entities/Round.entity.js';
import { HandEntity } from '../../entities/Hand.entity.js';
import { GamingSessionEntity } from '../../entities/Gaming.entity.js';
import { Model } from '../Model.js';
import { AnnualReportModel } from '../AnnualReportModel.js';

it('aggregates real PostgreSQL rows across UTC boundaries without multiplying multi-win rounds', async () => {
  const orm = await MikroORM.init(config());
  const repo = Repository.instance(
    { 'x-current-person-id': '7', 'x-auth-token': 'test-token' },
    orm
  );
  repo.mockFrey();
  await repo.em.begin();
  try {
    await repo.em.execute("set local timezone = 'Pacific/Honolulu'");
    const model = Model.getModel(repo, AnnualReportModel);
    const before = await model.report({ startYear: 2000, endYear: 2002 });
    const event = makeEvent(repo.em);
    event.startTime = '2000-12-31 23:59:59';
    event.syncStart = 1;
    const local = makeEvent(repo.em);
    local.isOnline = 0;
    const undated = makeEvent(repo.em);
    const session = (
      owner: typeof event,
      endDate: string,
      status: SessionStatus = SessionStatus.SESSION_STATUS_FINISHED
    ) => {
      const value = Object.assign(new SessionEntity(), {
        event: owner,
        status,
        startDate: '2000-12-31 23:59:58',
        endDate,
        extraTime: 0,
      });
      repo.em.persist(value);
      return value;
    };
    const old = session(event, '2000-12-31 23:59:59');
    const next = session(event, '2001-01-01 00:00:00');
    session(local, '2001-01-01 01:00:00');
    const cancelled = session(
      undated,
      '2001-01-02 00:00:00',
      SessionStatus.SESSION_STATUS_CANCELLED
    );
    const pending = session(event, '2001-01-02 00:00:00', SessionStatus.SESSION_STATUS_INPROGRESS);
    const outcomes = [
      RoundOutcome.ROUND_OUTCOME_CHOMBO,
      RoundOutcome.ROUND_OUTCOME_DRAW,
      RoundOutcome.ROUND_OUTCOME_ABORT,
      RoundOutcome.ROUND_OUTCOME_MULTIRON,
      RoundOutcome.ROUND_OUTCOME_NAGASHI,
      RoundOutcome.ROUND_OUTCOME_RON,
      RoundOutcome.ROUND_OUTCOME_TSUMO,
    ];
    for (const [index, outcome] of outcomes.entries()) {
      const round = Object.assign(new RoundEntity(), {
        event,
        session: next,
        outcome,
        round: index + 1,
        honba: 0,
        endDate: '2000-12-31 23:59:59',
      });
      repo.em.persist(round);
      if (outcome === RoundOutcome.ROUND_OUTCOME_MULTIRON)
        for (const winnerId of [1, 2, 3])
          repo.em.persist(Object.assign(new HandEntity(), { round, winnerId }));
    }
    for (const owner of [old, cancelled, pending])
      repo.em.persist(
        Object.assign(new RoundEntity(), {
          event: owner.event,
          session: owner,
          outcome: RoundOutcome.ROUND_OUTCOME_RON,
          round: 1,
          honba: 0,
        })
      );
    repo.em.persist(
      Object.assign(new GamingSessionEntity(), {
        matchId: `annual-test-${event.id}-${Date.now()}`,
        fingerprint: 'test',
        changes: [],
        finishedAt: new Date('2001-01-01T00:00:00Z'),
      })
    );
    await repo.em.flush();
    const after = await model.report({ startYear: 2000, endYear: 2002 });
    const delta = after.years.map((year, index) =>
      Object.fromEntries(
        Object.entries(year).map(([field, count]) => [
          field,
          field === 'year' ? count : count - before.years[index][field as keyof typeof year],
        ])
      )
    );
    expect(delta[0]).toMatchObject({
      year: 2000,
      events: 2,
      tournaments: 1,
      onlineEvents: 1,
      games: 1,
      rounds: 1,
      ron: 1,
      standaloneGames: 0,
    });
    expect(delta[1]).toMatchObject({
      year: 2001,
      events: 0,
      games: 2,
      rounds: 7,
      chombo: 1,
      draws: 1,
      abortive: 1,
      multiron: 1,
      nagashi: 1,
      ron: 1,
      tsumo: 1,
      standaloneGames: 1,
    });
    expect(delta[2]).toMatchObject({
      year: 2002,
      events: 0,
      games: 0,
      rounds: 0,
      standaloneGames: 0,
    });
    expect(after.undatedEvents - before.undatedEvents).toBe(1);
  } finally {
    await repo.em.rollback();
    await orm.close();
  }
});
