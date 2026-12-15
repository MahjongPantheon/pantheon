import { vi } from 'vitest';
import { PlatformType, SessionStatus } from 'tsclients/proto/atoms.pb.js';
import { prepareTestEntities } from '../../tests/eventFixtures.js';
import { makePlayer } from '../../tests/playerFixtures.js';
import { Model } from '../Model.js';
import { PantheonTournamentModel } from '../PantheonTournamentModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { SessionModel } from '../SessionModel.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import { EventRegisteredPlayersEntity } from '../../entities/EventRegisteredPlayers.entity.js';
import { PantheonTournamentEntity } from '../../entities/PantheonTournament.entity.js';
import { BOT_REPLACEMENT_ID, tournamentGraceMs } from '../../../../Common/pantheonTournament.js';
import { Repository } from '../../services/Repository.js';

async function fixture() {
  const [repo, event, regs] = await prepareTestEntities();
  repo.mockSkirnir();
  event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
  event.syncStart = 1;
  event.syncEnd = 1;
  vi.spyOn(repo.meta, 'isInternalQuery', 'get').mockReturnValue(true);
  vi.spyOn(Model.getModel(repo, PlayerModel), 'findById').mockImplementation(async (ids) =>
    ids.map(makePlayer)
  );
  const model = Model.getModel(repo, PantheonTournamentModel);
  const session = Model.getModel(repo, SessionModel).startSession(event, [1, 2, 3, 4], 1);
  await model.publishSeating(event, [session]);
  await repo.em.flush();
  const state = await model.lobby({ eventId: event.id, playerId: 1, seatingId: '' });
  const player = (playerId: number) => ({
    eventId: event.id,
    playerId,
    seatingId: state.seatingId,
  });
  const advance = (presentPlayerIds = [1, 2, 3, 4], ownerId = 'worker-one') =>
    model.advance({
      eventId: event.id,
      seatingId: state.seatingId,
      ownerId,
      presentPlayerIds,
      progress: [],
    });
  return { repo, event, regs, model, session, state, player, advance };
}

afterEach(() => vi.restoreAllMocks());

it('reports completed tables while other tables are running and clears completion for new seating', async () => {
  const { repo, event, model, session, player } = await fixture();
  try {
    const sessions = Model.getModel(repo, SessionModel);
    const other = sessions.startSession(event, [5, 6, 7, 8], 2);
    await model.publishSeating(event, [session, other]);
    const run = await repo.em.findOneOrFail(PantheonTournamentEntity, { event: event.id });
    run.phase = 'running';
    await repo.em.flush();
    // Recording can complete one table in another request before the whole session ends.
    await repo.em.nativeUpdate(SessionEntity, session.id, {
      status: SessionStatus.SESSION_STATUS_FINISHED,
    });
    const { tournaments } = await model.list();
    const state = tournaments.find((t) => t.eventId === event.id)!;
    expect(state.phase).toBe('running');
    expect(state.tables.map((t) => [t.tableIndex, t.finished])).toEqual([
      [1, true],
      [2, false],
    ]);
    const own = await model.lobby(player(1));
    expect(own.tables).toHaveLength(1);
    expect(own.tables[0].finished).toBe(true);
    const next = sessions.startSession(event, [1, 2, 3, 4], 1);
    await model.publishSeating(event, [next]);
    await repo.em.flush();
    const seating = await model.lobby(player(1));
    expect(seating.phase).toBe('seated');
    expect(seating.tables[0].finished).toBe(false);
  } finally {
    await repo.destroy();
  }
});

function competingModel(repo: Repository) {
  const fork = Repository.instance({}, repo.db);
  vi.spyOn(fork.meta, 'isInternalQuery', 'get').mockReturnValue(true);
  vi.spyOn(Model.getModel(fork, PlayerModel), 'findById').mockImplementation(async (ids) =>
    ids.map(makePlayer)
  );
  return Model.getModel(fork, PantheonTournamentModel);
}

function barrier() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('clears only the requested human readiness before startup and rejects stale or replaced seats', async () => {
  const { repo, event, model, player, advance } = await fixture();
  try {
    for (const id of [1, 2, 3, 4]) await model.ready(player(id));
    expect((await model.unready(player(1))).readyPlayerIds).toEqual([2, 3, 4]);
    await model.unready(player(1));
    await model.ready(player(1));
    await repo.em.transactional(() => model.start(event.id));
    expect((await model.unready(player(1))).readyPlayerIds).toEqual([2, 3, 4]);
    expect((await advance()).phase).toBe('waiting');
    await expect(model.unready({ ...player(2), seatingId: 'stale' })).rejects.toThrow(
      'Seating changed'
    );
    const registration = await repo.em.findOneOrFail(EventRegisteredPlayersEntity, {
      event: event.id,
      playerId: 2,
    });
    registration.replacementId = BOT_REPLACEMENT_ID;
    await repo.em.flush();
    await expect(model.unready(player(2))).rejects.toThrow('no human seat');
  } finally {
    await repo.destroy();
  }
});

it('does not withdraw readiness when session startup wins the event lock', async () => {
  const { repo, event, model, player, advance } = await fixture();
  const locked = barrier();
  const release = barrier();
  let starting: Promise<unknown> | undefined;
  try {
    for (const id of [1, 2, 3, 4]) await model.ready(player(id));
    await repo.em.transactional(() => model.start(event.id));
    const other = competingModel(repo);
    starting = repo.em.transactional(async () => {
      await advance();
      await repo.em.flush();
      locked.resolve();
      await release.promise;
    });
    await Promise.race([locked.promise, starting]);
    const withdrawal = other.unready(player(1));
    release.resolve();
    await starting;
    const result = await withdrawal;
    expect(result.phase).toBe('running');
    expect(result.readyPlayerIds).toContain(1);
    expect((await model.lobby(player(1))).readyPlayerIds).toContain(1);
  } finally {
    release.resolve();
    await starting?.catch(() => {});
    await repo.destroy();
  }
});

it('keeps the session waiting when withdrawal wins the event lock', async () => {
  const { repo, event, model, player, state } = await fixture();
  const locked = barrier();
  const release = barrier();
  let withdrawing: Promise<unknown> | undefined;
  try {
    for (const id of [1, 2, 3, 4]) await model.ready(player(id));
    await repo.em.transactional(() => model.start(event.id));
    const other = competingModel(repo);
    withdrawing = repo.em.transactional(async () => {
      await model.unready(player(1));
      await repo.em.flush();
      locked.resolve();
      await release.promise;
    });
    await Promise.race([locked.promise, withdrawing]);
    const starting = other.advance({
      eventId: event.id,
      seatingId: state.seatingId,
      ownerId: 'worker-two',
      presentPlayerIds: [1, 2, 3, 4],
      progress: [],
    });
    release.resolve();
    await withdrawing;
    const result = await starting;
    expect(result.phase).toBe('waiting');
    expect(result.readyPlayerIds).not.toContain(1);
  } finally {
    release.resolve();
    await withdrawing?.catch(() => {});
    await repo.destroy();
  }
});

it('stores live round and honba progress only for the current dispatcher and unfinished seated sessions', async () => {
  const { repo, event, model, player, advance, session, state } = await fixture();
  try {
    for (const id of [1, 2, 3, 4]) await model.ready(player(id));
    await repo.em.transactional(() => model.start(event.id));
    const running = await advance();
    const payload = {
      eventId: event.id,
      seatingId: state.seatingId,
      ownerId: 'worker-one',
      presentPlayerIds: [],
      progress: [{ matchId: running.tables[0].matchId, roundIndex: 6, honbaCount: 3 }],
    };
    await model.advance({ ...payload, ownerId: 'worker-two' });
    await repo.em.refresh(session);
    expect(session.intermediateResults!.round).toBe(1);
    await model.advance(payload);
    await repo.em.refresh(session);
    expect(session.intermediateResults).toMatchObject({
      round: 6,
      honba: 3,
      scores: { 1: 25000, 2: 25000, 3: 25000, 4: 25000 },
    });
    await model.advance({ ...payload, progress: [{ ...payload.progress[0], honbaCount: 2 }] });
    await repo.em.refresh(session);
    expect(session.intermediateResults!.honba).toBe(3);
    await expect(
      model.advance({ ...payload, progress: [{ ...payload.progress[0], matchId: 'old-seating' }] })
    ).rejects.toThrow('this seating');
    session.status = SessionStatus.SESSION_STATUS_FINISHED;
    await repo.em.flush();
    await model.advance({ ...payload, progress: [{ ...payload.progress[0], roundIndex: 7 }] });
    await repo.em.refresh(session);
    expect(session.intermediateResults!.round).toBe(6);
  } finally {
    await repo.destroy();
  }
});

it('waits for Start and every human to be ready and present, then snapshots replacements and leases one dispatcher', async () => {
  const { repo, event, model, player, advance, session } = await fixture();
  try {
    const notify = vi.spyOn(repo.skirnir, 'messageSessionStartingSoon');
    for (const id of [1, 2, 3, 4]) await model.ready(player(id));
    expect((await advance()).phase).toBe('seated');
    await repo.em.transactional(() => model.start(event.id));
    expect((await advance([1, 2, 3])).phase).toBe('waiting');
    expect(notify).toHaveBeenCalledWith([4], event.id);
    const running = await advance();
    expect(running.phase).toBe('running');
    expect(running.dispatchOwner).toBe('worker-one');
    expect((await advance([1, 2, 3, 4], 'worker-two')).dispatchOwner).toBe('worker-one');
    expect(await repo.em.count(SessionEntity, { event: event.id })).toBe(1);
    await repo.em.refresh(session);
    expect(session.intermediateResults!.replacements).toEqual({});
    await expect(model.ready(player(1))).rejects.toThrow('no longer accepting');
    await expect(model.reset(event.id)).rejects.toThrow('Cannot reset');
  } finally {
    await repo.destroy();
  }
});

it('replaces absent and unready players at the deadline and rejects late/stale readiness', async () => {
  const { repo, event, model, player, advance, session } = await fixture();
  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
  try {
    await model.ready(player(1));
    await model.ready(player(2));
    await model.ready(player(3));
    await repo.em.transactional(() => model.start(event.id));
    expect((await advance([1, 2])).phase).toBe('waiting');
    clock.mockReturnValue(now + tournamentGraceMs);
    await expect(model.ready(player(4))).rejects.toThrow('no longer accepting');
    const state = await advance([1, 2]);
    expect(state.phase).toBe('running');
    expect(state.tables[0].botPlayerIds).toEqual([3, 4]);
    expect(
      (
        await repo.em.findAll(EventRegisteredPlayersEntity, {
          where: { event: event.id },
          orderBy: { playerId: 'asc' },
        })
      ).map((r) => r.replacementId ?? null)
    ).toEqual([null, null, BOT_REPLACEMENT_ID, BOT_REPLACEMENT_ID]);
    await repo.em.refresh(session);
    expect(session.intermediateResults!.replacements).toEqual({
      3: BOT_REPLACEMENT_ID,
      4: BOT_REPLACEMENT_ID,
    });
    const reg = await repo.em.findOneOrFail(EventRegisteredPlayersEntity, {
      event: event.id,
      playerId: 3,
    });
    reg.replacementId = undefined;
    await repo.em.flush();
    expect((await advance()).tables[0].botPlayerIds).toEqual([3, 4]);
    const notify = vi.spyOn(repo.skirnir, 'messagePlayerDisconnected');
    const payload = { eventId: event.id, matchId: state.tables[0].matchId, playerId: 1 };
    await model.disconnected(payload);
    await model.disconnected(payload);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(event.id, 1, 1);
    await expect(model.disconnected({ ...payload, playerId: 3 })).rejects.toThrow(
      'does not belong'
    );
  } finally {
    await repo.destroy();
  }
});

it('clears ready confirmations on reset and keeps the lobby response restricted to the player table', async () => {
  const { repo, event, model, player, state, session } = await fixture();
  try {
    const other = Model.getModel(repo, SessionModel).startSession(event, [5, 6, 7, 8], 2);
    await model.publishSeating(event, [session, other]);
    await repo.em.flush();
    await expect(model.ready(player(1))).rejects.toThrow('no longer accepting');
    const lobby = await model.lobby(player(1));
    expect(lobby.tables).toHaveLength(1);
    expect(lobby.players.map((p) => p.id)).toEqual([1, 2, 3, 4]);
    expect(lobby.readyPlayerIds).toEqual([]);
    expect(lobby.dispatchOwner).toBe('');
    expect(lobby.seatingId).not.toBe(state.seatingId);
    await model.reset(event.id);
    await repo.em.flush();
    expect(await repo.em.count(PantheonTournamentEntity, { event: event.id })).toBe(0);
    session.status = SessionStatus.SESSION_STATUS_FINISHED;
    session.replayHash = 'pantheon:' + lobby.tables[0].matchId;
    await repo.em.flush();
    const notify = vi.spyOn(repo.skirnir, 'messagePlayerDisconnected');
    await model.disconnected({ eventId: event.id, matchId: lobby.tables[0].matchId, playerId: 1 });
    expect(notify).toHaveBeenCalledWith(event.id, 1, 1);
  } finally {
    await repo.destroy();
  }
});

it('fills only missing roster seats with reusable bot identities, and preserves ordinary replacement IDs', async () => {
  const [repo, event, regs] = await prepareTestEntities();
  try {
    event.onlinePlatform = PlatformType.PLATFORM_TYPE_PANTHEON;
    event.syncStart = 1;
    for (const reg of regs.slice(1)) reg.ignoreSeating = 1;
    await repo.em.flush();
    vi.spyOn(repo.meta, 'personId', 'get').mockReturnValue(1);
    vi.spyOn(Model.getModel(repo, PlayerModel), 'isEventAdmin').mockResolvedValue(true);
    vi.spyOn(repo.frey, 'GetTournamentBotPlayers').mockResolvedValue({ personIds: [11, 12, 13] });
    const model = Model.getModel(repo, PantheonTournamentModel);
    await model.addBots(event.id);
    await model.addBots(event.id);
    const active = await repo.em.findAll(EventRegisteredPlayersEntity, {
      where: { event: event.id, ignoreSeating: 0 },
      orderBy: { playerId: 'asc' },
    });
    expect(active.map((r) => r.playerId)).toEqual([1, 11, 12, 13]);
    expect(active.slice(1).map((r) => r.replacementId)).toEqual([
      BOT_REPLACEMENT_ID,
      BOT_REPLACEMENT_ID,
      BOT_REPLACEMENT_ID,
    ]);
    const { EventRegistrationModel } = await import('../EventRegistrationModel.js');
    const registrations = Model.getModel(repo, EventRegistrationModel);
    const replacement = (replacementId: number) =>
      registrations.updatePlayerReplacement({ eventId: event.id, playerId: 1, replacementId });
    await replacement(BOT_REPLACEMENT_ID);
    await replacement(-1);
    await expect(replacement(99)).rejects.toThrow('use a bot');
    event.isOnline = 0;
    await repo.em.flush();
    await replacement(99);
    expect(
      (await repo.em.findOneOrFail(EventRegisteredPlayersEntity, { event: event.id, playerId: 1 }))
        .replacementId
    ).toBe(99);
    await expect(replacement(BOT_REPLACEMENT_ID)).rejects.toThrow('only in online tournaments');
    await replacement(-1);
    expect(
      (await repo.em.findOneOrFail(EventRegisteredPlayersEntity, { event: event.id, playerId: 1 }))
        .replacementId
    ).toBeNull();
  } finally {
    await repo.destroy();
  }
});
