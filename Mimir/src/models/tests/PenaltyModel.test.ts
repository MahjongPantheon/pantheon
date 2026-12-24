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

import { SessionPlayerEntity } from '../../entities/SessionPlayer.entity.js';
import { vi } from 'vitest';
import { Model } from '../Model.js';
import { PenaltyModel } from '../PenaltyModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { EventModel } from '../EventModel.js';
import { RoundModel } from '../RoundModel.js';
import { PlayerHistoryModel } from '../PlayerHistoryModel.js';
import { PlayerStatsModel } from '../PlayerStatsModel.js';
import { Repository } from '../../services/Repository.js';
import { EventEntity } from '../../entities/Event.entity.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import { SessionResultsEntity } from '../../entities/SessionResults.entity.js';
import { RoundEntity } from '../../entities/Round.entity.js';
import { HandEntity } from '../../entities/Hand.entity.js';
import { RulesetEntity } from '../../entities/Ruleset.entity.js';
import { SessionStatus } from 'tsclients/proto/atoms.pb.js';
import { init } from '../../tests/initOrm.js';
import { makePlayer } from '../../tests/playerFixtures.js';

const orm = await init();
const repo = Repository.instance({ 'x-current-person-id': '1' }, orm);
const model = Model.getModel(repo, PenaltyModel);
const players = Model.getModel(repo, PlayerModel);
const events = Model.getModel(repo, EventModel);
const history = Model.getModel(repo, PlayerHistoryModel);
const stats = Model.getModel(repo, PlayerStatsModel);
const rounds = Model.getModel(repo, RoundModel);
const playerData = [1, 2, 3, 4].map(makePlayer);

describe('Penalty games', () => {
  beforeEach(() => {
    // Persistence is mocked here; transaction behavior has its own database-backed tests.
    vi.spyOn(repo.em, 'transactional').mockImplementation(async (callback) => callback(repo.em));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    repo.em.clear();
  });
  afterAll(() => repo.destroy());

  it.each(['ema', 'sanma'] as const)(
    'assigns the fixed replacement penalty to each real player (%s)',
    async (preset) => {
      const event = Object.assign(new EventEntity(), {
        id: 19,
        ruleset: RulesetEntity.createRuleset(preset),
      });
      const realPlayers = playerData.slice(0, event.ruleset.playerCount);
      event.ruleset.rules.replacementPlayerFixedPoints = -30000;
      vi.spyOn(players, 'isEventAdmin').mockResolvedValue(true);
      vi.spyOn(players, 'findById').mockResolvedValue(realPlayers);
      vi.spyOn(events, 'findById').mockResolvedValue([event]);
      vi.spyOn(repo.em, 'execute').mockResolvedValue([{ id: 21 }]);
      const persist = vi.spyOn(repo.em, 'persist');
      vi.spyOn(repo.em, 'flush').mockResolvedValue();
      const newHistory = vi.spyOn(history, 'makeNewHistoryItem').mockResolvedValue();
      const schedule = vi.spyOn(stats, 'scheduleRebuildPlayersStats').mockResolvedValue();
      const result = await model.addPenaltyGame({
        eventId: 19,
        players: realPlayers.map((p) => p.id),
      });
      expect(result.sessionHash).toMatch(/^[a-f0-9]+$/);
      const entities = persist.mock.calls.flatMap(([entity]) =>
        Array.isArray(entity) ? entity : [entity]
      );
      const results = [
        ...new Set(entities.filter((entity) => entity instanceof SessionResultsEntity)),
      ] as SessionResultsEntity[];
      expect(
        results.map((item) => ({
          playerId: item.playerId,
          ratingDelta: item.ratingDelta,
          score: item.score,
        }))
      ).toEqual(
        realPlayers.map(({ id }) => ({
          playerId: id,
          ratingDelta: -30000,
          score: event.ruleset.rules.startPoints,
        }))
      );
      const session = entities.find((entity) => entity instanceof SessionEntity) as SessionEntity;
      expect(session.status).toBe(SessionStatus.SESSION_STATUS_FINISHED);
      expect(session.endDate).toBeDefined();
      expect(session.intermediateResults?.playerIds).toEqual(realPlayers.map((p) => p.id));
      const seats = [
        ...new Set(entities.filter((entity) => entity instanceof SessionPlayerEntity)),
      ] as SessionPlayerEntity[];
      expect(seats.map((p) => p.playerId)).toEqual(
        preset === 'sanma' ? [1, 2, 3, -1] : [1, 2, 3, 4]
      );
      expect(newHistory).toHaveBeenCalledTimes(event.ruleset.playerCount);
      expect(newHistory).toHaveBeenCalledWith(event.ruleset, 1, 19, 21, -30000, 1);
      expect(schedule).toHaveBeenCalledWith(19);
    }
  );

  it('requires administrator rights before adding a penalty game', async () => {
    vi.spyOn(players, 'isEventAdmin').mockResolvedValue(false);
    const find = vi.spyOn(events, 'findById');
    await expect(model.addPenaltyGame({ eventId: 19, players: [1, 2, 3, 4] })).rejects.toThrow(
      'necessary permissions'
    );
    expect(find).not.toHaveBeenCalled();
  });

  it('rejects missing events and incomplete player lists', async () => {
    vi.spyOn(players, 'isEventAdmin').mockResolvedValue(true);
    const find = vi.spyOn(events, 'findById').mockResolvedValue([]);
    await expect(model.addPenaltyGame({ eventId: 19, players: [1, 2, 3, 4] })).rejects.toThrow(
      'Event not found'
    );
    find.mockResolvedValue([
      Object.assign(new EventEntity(), { ruleset: RulesetEntity.createRuleset('ema') }),
    ]);
    vi.spyOn(players, 'findById').mockResolvedValue(playerData.slice(0, 3));
    await expect(model.addPenaltyGame({ eventId: 19, players: [1, 2, 3, 4] })).rejects.toThrow(
      'Some players were not found'
    );
  });

  it('lists chombo penalties with their configured amount and player details', async () => {
    const event = Object.assign(new EventEntity(), {
      id: 19,
      ruleset: RulesetEntity.createRuleset('ema'),
    });
    vi.spyOn(players, 'isEventAdmin').mockResolvedValue(false);
    vi.spyOn(players, 'isEventReferee').mockResolvedValue(true);
    vi.spyOn(repo.em, 'findOne').mockResolvedValue(event);
    vi.spyOn(rounds, 'findChomboInEvent').mockResolvedValue([
      Object.assign(new RoundEntity(), {
        hands: [Object.assign(new HandEntity(), { loserId: 2 })],
      }),
    ]);
    const findPlayers = vi.spyOn(players, 'findById').mockResolvedValue([playerData[1]]);
    const result = await model.listChombo(19);
    expect(result.chombos).toEqual([{ playerId: 2, amount: event.ruleset.rules.chomboAmount }]);
    expect(result.players).toEqual([
      { id: 2, title: 'Player 2', tenhouId: '', hasAvatar: false, lastUpdate: '', roninId: '' },
    ]);
    expect(findPlayers).toHaveBeenCalledWith([2]);
  });
});
