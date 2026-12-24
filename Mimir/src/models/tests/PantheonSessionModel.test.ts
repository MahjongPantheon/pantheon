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

import { vi } from 'vitest';
import { PlatformType, Round, TsumoResult } from 'tsclients/proto/atoms.pb.js';
import { PantheonSessionPayload } from 'tsclients/proto/mimir.pb.js';
import { prepareTestEntities } from '../../tests/eventFixtures.js';
import { makePlayer } from '../../tests/playerFixtures.js';
import { Model } from '../Model.js';
import { PantheonSessionModel } from '../PantheonSessionModel.js';
import { OnlineSessionModel } from '../OnlineSessionModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { PlayerHistoryModel } from '../PlayerHistoryModel.js';
import { CronModel } from '../CronModel.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import { SessionResultsEntity } from '../../entities/SessionResults.entity.js';
import { RoundEntity } from '../../entities/Round.entity.js';
import { SessionModel } from '../SessionModel.js';
import { PantheonTournamentModel } from '../PantheonTournamentModel.js';
import { PantheonTournamentEntity } from '../../entities/PantheonTournament.entity.js';
import { SessionPlayerEntity } from '../../entities/SessionPlayer.entity.js';
import { BOT_REPLACEMENT_ID } from '../../../../Common/pantheonTournament.js';
import { PantheonSessionHistoryEntity } from '../../entities/PantheonSessionHistory.entity.js';

it.each([false, true])(
  'stores final standings, round metadata and full history atomically and accepts retry delivery (tournament: %s)',
  async (tournament) => {
    const [repo, event] = await prepareTestEntities();
    const model = Model.getModel(repo, PantheonSessionModel);
    try {
      vi.spyOn(repo.meta, 'isInternalQuery', 'get').mockReturnValue(true);
      event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
      event.syncStart = tournament ? 1 : 0;
      await repo.em.flush();
      expect(
        (await model.getConfig({ eventId: event.id, playerIds: [1, 2, 3, 4] }))
          .spectatorDelaySeconds
      ).toBe(300);
      event.spectatorDelaySeconds = 0;
      await repo.em.flush();
      expect(
        (await model.getConfig({ eventId: event.id, playerIds: [1, 2, 3, 4] }))
          .spectatorDelaySeconds
      ).toBe(0);
      const online = Model.getModel(repo, OnlineSessionModel);
      const store = online.storeParsedSession.bind(online);
      // SQLite has no PostgreSQL sequence reservation. All actual inserts and rating calculations run.
      vi.spyOn(online, 'storeParsedSession').mockImplementation((...args) => {
        if (!tournament) args[1].id = 123;
        return store(...args);
      });
      vi.spyOn(Model.getModel(repo, PlayerModel), 'findById').mockResolvedValue(
        [1, 2, 3, 4].map(makePlayer)
      );
      const cron = Model.getModel(repo, CronModel);
      vi.spyOn(
        Model.getModel(repo, PlayerHistoryModel),
        'findAllLastByEventAndPlayer'
      ).mockResolvedValue([]);
      vi.spyOn(cron, 'scheduleRecalcStats').mockResolvedValue();
      vi.spyOn(cron, 'scheduleRecalcAchievements').mockResolvedValue();
      if (tournament) {
        const session = Model.getModel(repo, SessionModel).startSession(event, [1, 2, 3, 4], 1);
        await Model.getModel(repo, PantheonTournamentModel).publishSeating(event, [session]);
        await repo.em.flush();
        const run = await repo.em.findOneOrFail(PantheonTournamentEntity, { event: event.id });
        run.phase = 'running';
        run.tables[0].matchId = '00000000-0000-4000-8000-000000000001';
        run.tables[0].botPlayerIds = [3];
        session.intermediateResults!.replacements = { 3: BOT_REPLACEMENT_ID };
        await repo.em.flush();
      }
      const before = { 1: 25000, 2: 25000, 3: 25000, 4: 25000 };
      const after = { 1: 0, 2: 52000, 3: 24000, 4: 24000 };
      const data = PantheonSessionPayload.initialize({
        eventId: event.id,
        matchId: '00000000-0000-4000-8000-000000000001',
        playerIds: [1, 2, 3, 4],
        startedAt: '2026-11-22T00:00:00Z',
        replayLink: 'https://skadi.example.org/replay/00000000-0000-4000-8000-000000000001',
        finishedAt: '2026-11-22T00:10:00Z',
        history: JSON.stringify({ version: 1, entries: [{ draw: 55 }, { discard: 55 }] }),
        rounds: [
          {
            outcome: Round.initialize({
              tsumo: TsumoResult.initialize({
                roundIndex: 1,
                honba: 2,
                winnerId: 2,
                han: 1,
                fu: 30,
                yaku: [36],
              }),
            }),
            scoresBefore: before,
            scoresAfter: after,
            riichiBefore: 0,
            riichiAfter: 0,
          },
        ],
      });
      await expect(model.getConfig({ eventId: event.id, playerIds: [5] })).rejects.toThrow(
        'not registered'
      );
      await expect(model.getConfig({ eventId: event.id, playerIds: [-1] })).rejects.toThrow(
        'human'
      );
      // The organizer can edit future games while an already-seated game finishes.
      data.startingPoints = 25000;
      event.ruleset.rules.startPoints = 35000;
      await repo.em.flush();
      // Exercise the real binary map defaults, including a player ending at zero.
      const wireData = PantheonSessionPayload.decode(PantheonSessionPayload.encode(data));
      expect(Object.hasOwn(wireData.rounds[0].scoresAfter, 1)).toBe(true);
      const missingPlayer = structuredClone(wireData);
      delete missingPlayer.rounds[0].scoresAfter[1];
      await expect(model.record(missingPlayer)).rejects.toThrow('Invalid session scores');
      const result = await model.record(wireData);
      expect(await model.record(data)).toEqual(result);
      expect(await repo.em.count(SessionEntity, { event: event.id })).toBe(1);
      expect(await repo.em.count(SessionPlayerEntity, { session: { event: event.id } })).toBe(4);
      if (tournament) {
        expect(
          (await repo.em.findOneOrFail(PantheonTournamentEntity, { event: event.id })).phase
        ).toBe('finished');
        expect((await repo.em.findAll(SessionEntity))[0].intermediateResults!.replacements).toEqual(
          { 3: BOT_REPLACEMENT_ID }
        );
      }
      expect((await repo.em.findAll(SessionEntity))[0].origLink).toBe(data.replayLink);
      const standings = await repo.em.findAll(SessionResultsEntity, { orderBy: { place: 'asc' } });
      expect(standings.map((row) => [row.playerId, row.score])).toEqual([
        [2, 52000],
        [3, 24000],
        [4, 24000],
        [1, 0],
      ]);
      const rounds = await repo.em.findAll(RoundEntity);
      expect(rounds[0].lastSessionState?.scores).toEqual(before);
      expect(rounds[0].honba).toBe(2);
      expect((await repo.em.findAll(PantheonSessionHistoryEntity))[0].history).toBe(data.history);
      expect(await model.getHistory(result.sessionHash)).toEqual({ history: data.history });
      vi.spyOn(repo.meta, 'isInternalQuery', 'get').mockReturnValue(false);
      await expect(model.record(data)).rejects.toThrow('Internal query required');
      await expect(model.getConfig({ eventId: event.id, playerIds: [1] })).rejects.toThrow(
        'Internal query required'
      );
      await expect(model.getHistory(result.sessionHash)).rejects.toThrow('participant');
    } finally {
      vi.restoreAllMocks();
      await repo.destroy();
    }
  }
);
