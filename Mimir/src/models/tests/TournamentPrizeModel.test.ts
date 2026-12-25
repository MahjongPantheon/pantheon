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
import {
  PlatformType,
  PlayerInRating,
  TournamentPrize,
  SessionStatus,
} from 'tsclients/proto/atoms.pb.js';
import { prepareTestEntities } from '../../tests/eventFixtures.js';
import { makePlayer } from '../../tests/playerFixtures.js';
import { PlayerHistoryEntity } from '../../entities/PlayerHistory.entity.js';
import { EventEntity } from '../../entities/Event.entity.js';
import { TournamentPrizeEntity } from '../../entities/TournamentPrize.entity.js';
import { Model } from '../Model.js';
import { EventModel } from '../EventModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { SessionModel } from '../SessionModel.js';
import { TournamentPrizeModel } from '../TournamentPrizeModel.js';

const prize = (coins = 100) =>
  TournamentPrize.initialize({ coins, gems: 3, silverTickets: 2, goldTickets: 1 });
async function fixture() {
  const [repo, event] = await prepareTestEntities();
  event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
  event.syncStart = 1;
  vi.spyOn(repo.meta, 'personId', 'get').mockReturnValue(1);
  vi.spyOn(Model.getModel(repo, PlayerModel), 'isEventAdmin').mockResolvedValue(true);
  const admin = vi.spyOn(repo.frey, 'GetSuperadminFlag').mockResolvedValue({ isAdmin: true });
  vi.spyOn(repo.frey, 'GetTournamentBotPlayers').mockResolvedValue({ personIds: [] });
  const deliver = vi
    .spyOn(repo.frey, 'DeliverTournamentPrize')
    .mockResolvedValue({ success: true });
  const prizes = Model.getModel(repo, TournamentPrizeModel);
  const events = Model.getModel(repo, EventModel);
  const ratings = vi.spyOn(events, 'getRatingTable').mockResolvedValue({
    list: [3, 1, 2, 4].map((id) => PlayerInRating.initialize({ id, gamesPlayed: 1 })),
  });
  await prizes.configure(event, { places: [prize(300), prize(200), prize(100)] });
  await repo.em.flush();
  return { repo, event, admin, deliver, prizes, events, ratings };
}
afterEach(() => vi.restoreAllMocks());

it('freezes prizes in final rating order once and retries a lost delivery acknowledgment', async () => {
  const { repo, event, deliver, prizes, events, ratings } = await fixture();
  try {
    deliver.mockRejectedValueOnce(new Error('Response lost after delivery'));
    await events.finishEvent({ eventId: event.id });
    const pending = await repo.em.find(
      TournamentPrizeEntity,
      { event: event.id },
      { orderBy: { place: 'asc' } }
    );
    expect(pending.map((p) => [p.place, p.personId, p.resources.coins, p.delivered])).toEqual([
      [1, 3, 300, false],
      [2, 1, 200, true],
      [3, 2, 100, true],
    ]);
    expect((await repo.em.findOneOrFail(EventEntity, event.id)).finished).toBe(1);
    ratings.mockResolvedValue({ list: [PlayerInRating.initialize({ id: 4, gamesPlayed: 1 })] });
    await events.finishEvent({ eventId: event.id });
    expect(ratings).toHaveBeenCalledTimes(1);
    expect(ratings).toHaveBeenCalledWith([event.id], 'rating', 'desc', false, true, null, null);
    expect(deliver.mock.calls.map(([p]) => [p.place, p.personId])).toEqual([
      [1, 3],
      [2, 1],
      [3, 2],
      [1, 3],
    ]);
    expect(await prizes.deliverPending()).toBe(0);
    expect(await repo.em.count(TournamentPrizeEntity, { event: event.id })).toBe(3);
    await expect(prizes.configure(event, { places: [prize(900)] })).rejects.toThrow('finished');
  } finally {
    await repo.destroy();
  }
});

it('rejects unfinished sessions and keeps the event and outbox unchanged', async () => {
  const { repo, event, events } = await fixture();
  try {
    Model.getModel(repo, SessionModel).startSession(event, [1, 2, 3, 4], 1);
    await repo.em.flush();
    await expect(events.finishEvent({ eventId: event.id })).rejects.toThrow('Finish all');
    expect((await repo.em.findOneOrFail(EventEntity, event.id, { refresh: true })).finished).toBe(
      0
    );
    expect(await repo.em.count(TournamentPrizeEntity, {})).toBe(0);
  } finally {
    await repo.destroy();
  }
});

it('allows only superadmins to change prizes and validates the three-place resource limits', async () => {
  const { repo, event, admin, prizes } = await fixture();
  try {
    admin.mockResolvedValue({ isAdmin: false });
    await prizes.configure(event, { places: event.tournamentPrizes });
    await expect(prizes.configure(event, { places: [prize(1)] })).rejects.toThrow('superadmins');
    admin.mockResolvedValue({ isAdmin: true });
    for (const places of [
      [prize(-1)],
      [prize(1000001)],
      [prize(0.5)],
      [prize(), prize(), prize(), prize()],
    ])
      await expect(prizes.configure(event, { places })).rejects.toThrow('whole amounts');
    event.syncStart = 0;
    await expect(prizes.configure(event, { places: [prize(999)] })).rejects.toThrow(
      'Pantheon online tournament'
    );
  } finally {
    await repo.destroy();
  }
});

it('skips bot standings without moving prizes to different finishing places', async () => {
  const { repo, event, events, deliver } = await fixture();
  try {
    vi.mocked(repo.frey.GetTournamentBotPlayers).mockResolvedValue({ personIds: [1] });
    await events.finishEvent({ eventId: event.id });
    expect(deliver.mock.calls.map(([p]) => [p.place, p.personId, p.resources.coins])).toEqual([
      [1, 3, 300],
      [3, 2, 100],
    ]);
  } finally {
    await repo.destroy();
  }
});

it('awards the same top three players as the persisted event rating table', async () => {
  const { repo, event, events, ratings, deliver } = await fixture();
  try {
    ratings.mockRestore();
    vi.spyOn(repo.frey, 'GetPersonalInfo').mockImplementation(async ({ ids }) => ({
      people: ids.map(makePlayer),
    }));
    const session = Model.getModel(repo, SessionModel).startSession(event, [1, 2, 3, 4], 1);
    session.status = SessionStatus.SESSION_STATUS_FINISHED;
    await repo.em.flush();
    for (const [index, playerId] of [2, 4, 1, 3].entries()) {
      const history = new PlayerHistoryEntity();
      Object.assign(history, {
        playerId,
        event,
        sessionId: session.id,
        gamesPlayed: 1,
        avgPlace: index + 1,
        rating: 40000 - index * 10000,
      });
      repo.em.persist(history);
    }
    await repo.em.flush();
    const expected = await events.getRatingTable(
      [event.id],
      'rating',
      'desc',
      false,
      true,
      null,
      null
    );
    expect(expected.list.slice(0, 3).map((player) => player.id)).toEqual([2, 4, 1]);
    await events.finishEvent({ eventId: event.id });
    expect(deliver.mock.calls.map(([p]) => p.personId)).toEqual(
      expected.list.slice(0, 3).map((player) => player.id)
    );
  } finally {
    await repo.destroy();
  }
});
