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
import { PlatformType } from 'tsclients/proto/atoms.pb.js';
import { prepareTestEntities } from '../../tests/eventFixtures.js';
import { makePlayer } from '../../tests/playerFixtures.js';
import { Model } from '../Model.js';
import { EventModel } from '../EventModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { PantheonSessionModel } from '../PantheonSessionModel.js';
import { PantheonTournamentModel } from '../PantheonTournamentModel.js';
import { EventRegisteredPlayersEntity } from '../../entities/EventRegisteredPlayers.entity.js';
import { SessionModel } from '../SessionModel.js';
import { TournamentChanges } from '../../services/TournamentChanges.js';

afterEach(() => vi.restoreAllMocks());

it('lists open tournaments until completion and permits lobby entry without authorizing unregistered games', async () => {
  const [repo, event] = await prepareTestEntities();
  try {
    event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
    event.syncStart = 1;
    event.freeParticipation = true;
    await repo.em.flush();
    const events = Model.getModel(repo, EventModel);
    expect((await events.getMyEvents(100)).events.map((e) => e.id)).toContain(event.id);
    expect((await events.getMyEvents(0)).events).toEqual([]);
    vi.spyOn(repo.meta, 'isInternalQuery', 'get').mockReturnValue(true);
    const sessions = Model.getModel(repo, PantheonSessionModel);
    const payload = { eventId: event.id, playerIds: [100], lobbyOnly: true };
    expect((await sessions.getConfig(payload)).ruleset).toBeTruthy();
    await expect(sessions.getConfig({ ...payload, lobbyOnly: false })).rejects.toThrow(
      'not registered'
    );
    await expect(sessions.getConfig({ ...payload, playerIds: [1, 2, 3, 100] })).rejects.toThrow(
      'not registered'
    );
    await expect(sessions.getConfig({ ...payload, playerIds: [-100] })).rejects.toThrow(
      'human players'
    );
    const tournaments = Model.getModel(repo, PantheonTournamentModel);
    expect(
      (await tournaments.lobby({ eventId: event.id, playerId: 100, seatingId: '' })).isTournament
    ).toBe(true);
    event.finished = 1;
    await repo.em.flush();
    expect((await events.getMyEvents(100)).events).toEqual([]);
    await expect(sessions.getConfig(payload)).rejects.toThrow('finished');
    await expect(
      tournaments.lobby({ eventId: event.id, playerId: 100, seatingId: '' })
    ).rejects.toThrow('finished');
  } finally {
    await repo.destroy();
  }
});

it('registers a connected snapshot once, keeps existing registrations and rejects changes after seating', async () => {
  const [repo, event] = await prepareTestEntities();
  try {
    event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
    event.syncStart = 1;
    event.freeParticipation = true;
    await repo.em.flush();
    vi.spyOn(repo.meta, 'personId', 'get').mockReturnValue(1);
    vi.spyOn(Model.getModel(repo, PlayerModel), 'isEventAdmin').mockResolvedValue(true);
    vi.spyOn(Model.getModel(repo, PlayerModel), 'findById').mockImplementation(async (ids) =>
      ids.map(makePlayer)
    );
    const snapshot = vi
      .spyOn(TournamentChanges.prototype, 'onlinePlayers')
      .mockResolvedValue({ playerIds: [5, 6, 6] });
    const model = Model.getModel(repo, PantheonTournamentModel);
    await model.registerLobbyPlayers(event.id);
    await model.registerLobbyPlayers(event.id);
    const regs = await repo.em.findAll(EventRegisteredPlayersEntity, {
      where: { event: event.id },
    });
    expect(regs.map((reg) => reg.playerId).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
    snapshot.mockRejectedValueOnce(new Error('Presence unavailable'));
    await expect(model.registerLobbyPlayers(event.id)).rejects.toThrow('Presence unavailable');
    expect(await repo.em.count(EventRegisteredPlayersEntity, { event: event.id })).toBe(6);
    snapshot.mockResolvedValue({ playerIds: [7] });
    Model.getModel(repo, SessionModel).startSession(event, [1, 2, 3, 4], 1);
    await repo.em.flush();
    await expect(model.registerLobbyPlayers(event.id)).rejects.toThrow('before generating seating');
  } finally {
    await repo.destroy();
  }
});

it('requires event administrator access and free participation for bulk registration', async () => {
  const [repo, event] = await prepareTestEntities();
  try {
    event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
    event.syncStart = 1;
    await repo.em.flush();
    vi.spyOn(repo.meta, 'personId', 'get').mockReturnValue(1);
    const allowed = vi
      .spyOn(Model.getModel(repo, PlayerModel), 'isEventAdmin')
      .mockResolvedValue(false);
    const model = Model.getModel(repo, PantheonTournamentModel);
    await expect(model.registerLobbyPlayers(event.id)).rejects.toThrow('administrator');
    allowed.mockResolvedValue(true);
    await expect(model.registerLobbyPlayers(event.id)).rejects.toThrow('not enabled');
  } finally {
    await repo.destroy();
  }
});
