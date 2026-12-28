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

import { init } from '../../tests/initOrm.js';
import { createWorkerRepository } from '../../tests/workerRepository.js';
import { gamingFixture } from '../../tests/gamingFixture.js';
import { GamingModel } from '../GamingModel.js';
import { Model } from '../Model.js';
import {
  GamingPlayerEntity,
  GamingSessionEntity,
  GamingSessionPlayerEntity,
  GamingAchievementEntity,
} from '../../entities/Gaming.entity.js';
import { EventEntity } from '../../entities/Event.entity.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import { gamingWins } from '../../../../Common/gaming/model.js';
import type { RecordOnlineSessionPayload } from 'tsclients/proto/frey.pb.js';
import { guestIdBoundary } from '../../../../Common/guests.js';

const orm = await init();
const repo = await createWorkerRepository(orm, {
  'x-current-person-id': '2',
  'x-auth-token': 'test',
});
const model = Model.getModel(repo, GamingModel);
const internal = vi.spyOn(repo.meta, 'isInternalQuery', 'get');
const claim = vi.spyOn(repo.frey, 'ClaimGamingAccounts');
const coins = vi.spyOn(repo.frey, 'RecordGamingCoins');
const reward = vi.spyOn(repo.frey, 'CreditGamingAchievement');
const payload = (id = 'gaming-test'): RecordOnlineSessionPayload => {
  const game = gamingFixture(id);
  return {
    matchId: id,
    lobbyId: 0,
    game: JSON.stringify(game),
    players: game.players.map((player, index) => ({
      personId: player.id,
      startingScore: 25000,
      finalScore: game.scores[index],
    })),
  };
};

it.each(['friendly', 'practice'] as const)(
  'records %s games with local Eidolon seats, includes bots in places, and never awards or persists bot accounts',
  async (mode) => {
    const data = { ...payload(mode + '-eidolons'), [mode]: true };
    const ids = [2, -1, -2, -3];
    const game = JSON.parse(data.game!);
    game.players = game.players.map((player: { id: number }, seat: number) => ({
      ...player,
      id: ids[seat],
    }));
    data.game = JSON.stringify(game);
    data.players = data.players.map((player, seat) => ({ ...player, personId: ids[seat] }));
    expect(await model.record(data)).toEqual({ changes: [] });
    expect(await model.record(data)).toEqual({ changes: [] });
    expect(await repo.em.count(GamingSessionPlayerEntity, {})).toBe(1);
    expect(await repo.em.count(GamingPlayerEntity, { playerId: { $lt: 0 } })).toBe(0);
    expect(coins).not.toHaveBeenCalled();
    const own = await model.profile();
    expect(own.placements).toContainEqual(
      expect.objectContaining({ matchId: data.matchId, place: 3, [mode]: true })
    );
    expect(own.matches).toBe(0);
    expect(own.places).toEqual([0, 0, 0, 0]);
    expect(await repo.em.count(GamingAchievementEntity, {})).toBe(0);
    expect(own.rating.rating).toBe(432.125);
    expect(claim.mock.calls.every(([call]) => call.personIds.every((id) => id > 0))).toBe(true);
    await expect(model.record({ ...data, [mode]: false })).rejects.toMatchObject({
      code: 'invalid_argument',
    });
  }
);
it('rejects practice without exactly one registered human and three local bots, or with conflicting modes', async () => {
  for (const ids of [
    [1, 2, -1, -2],
    [1, -1, -2, -1001],
    [1, -1, -2, guestIdBoundary - 1],
    [guestIdBoundary - 1, -1, -2, -3],
  ]) {
    const data = { ...payload('invalid-practice'), practice: true };
    const game = JSON.parse(data.game!);
    game.players = game.players.map((p: { id: number }, seat: number) => ({ ...p, id: ids[seat] }));
    data.game = JSON.stringify(game);
    data.players = data.players.map((p, seat) => ({ ...p, personId: ids[seat] }));
    await expect(model.record(data)).rejects.toMatchObject({ code: 'invalid_argument' });
  }
  await expect(
    model.record({ ...payload('mixed-mode'), practice: true, friendly: true })
  ).rejects.toMatchObject({ code: 'invalid_argument' });
  expect(coins).not.toHaveBeenCalled();
  expect(claim).not.toHaveBeenCalled();
});
it('saves friendly results exactly once in history without changing ratings, statistics, achievements or coins', async () => {
  const data = { ...payload('friendly-history'), friendly: true };
  await model.ratings({ personIds: [1, 2, 3, 4] });
  const before = (await repo.em.find(GamingPlayerEntity, {})).map((row) => ({
    id: row.playerId,
    points: row.points,
    counters: structuredClone(row.counters),
  }));
  expect(await model.record(data)).toEqual({ changes: [] });
  expect(await model.record(data)).toEqual({ changes: [] });
  expect(coins).not.toHaveBeenCalled();
  expect(await repo.em.count(GamingSessionEntity, {})).toBe(1);
  expect(await repo.em.count(GamingSessionPlayerEntity, { friendly: true })).toBe(4);
  expect(await repo.em.count(GamingAchievementEntity, {})).toBe(0);
  repo.em.clear();
  expect(
    (await repo.em.find(GamingPlayerEntity, {})).map((row) => ({
      id: row.playerId,
      points: row.points,
      counters: row.counters,
    }))
  ).toEqual(before);
  const profile = await model.profile();
  expect(profile.matches).toBe(0);
  expect(profile.achievements.find((item) => item.id === 'played-1')?.family).toBe('played');
  expect(profile.placements).toEqual([
    expect.objectContaining({ matchId: data.matchId, friendly: true, number: 0 }),
  ]);
  await expect(model.record({ ...data, friendly: false })).rejects.toMatchObject({
    code: 'invalid_argument',
  });
  await expect(
    model.record({
      ...data,
      players: data.players.map((player, index) => ({
        ...player,
        finalScore: player.finalScore + (index === 0 ? 100 : 0),
      })),
    })
  ).rejects.toMatchObject({ code: 'invalid_argument' });
});
beforeAll(async () => {
  await orm.schema.create();
});
beforeEach(async () => {
  internal.mockReturnValue(true);
  reward.mockReset().mockResolvedValue({
    claimedAt: '2026-12-21T12:00:00.000Z',
    account: {
      rating: { personId: 2, rank: 'NOVICE', rating: 0 },
      coins: 5000,
      silverTickets: 0,
      goldTickets: 0,
      welcomeCompleted: false,
      nextCoinRefillAt: 0,
      canRefillCoins: false,
    },
  });
  claim.mockReset().mockImplementation(async ({ personIds }) => ({
    ratings: personIds.map((personId) => ({ personId, rating: 432.125, rank: 'ROOKIE' })),
    legacyChanges: [],
  }));
  coins.mockReset().mockResolvedValue({
    changes: [1, 2, 3, 4].map((personId) => ({
      personId,
      before: 432.125,
      after: 432.125,
      rankBefore: 'ROOKIE',
      rankAfter: 'ROOKIE',
      place: 1,
      coinsBefore: 3000,
      coinsAfter: 3500,
    })),
  });
  await repo.em.nativeDelete(GamingAchievementEntity, {});
  await repo.em.nativeDelete(GamingSessionPlayerEntity, {});
  await repo.em.nativeDelete(GamingSessionEntity, {});
  await repo.em.nativeDelete(GamingPlayerEntity, {});
  repo.em.clear();
});

it('only claims an achievement unlocked by the authenticated player', async () => {
  await expect(model.claimAchievement({ achievementId: 'played-1' })).rejects.toMatchObject({
    code: 'permission_denied',
  });
  const earned = new GamingAchievementEntity();
  earned.playerId = 2;
  earned.achievementId = 'played-1';
  earned.unlockedAt = new Date('2026-12-20T12:00:00Z');
  repo.em.persist(earned);
  await repo.em.flush();
  await expect(model.claimAchievement({ achievementId: 'played-10' })).rejects.toMatchObject({
    code: 'permission_denied',
  });
  internal.mockReturnValue(false);
  const auth = vi.spyOn(repo.frey, 'QuickAuthorize').mockResolvedValueOnce({ authSuccess: false });
  await expect(model.claimAchievement({ achievementId: 'played-1' })).rejects.toMatchObject({
    code: 'unauthenticated',
  });
  auth.mockRestore();
  expect(reward).not.toHaveBeenCalled();
  internal.mockReturnValue(true);
  const result = await model.claimAchievement({ achievementId: 'played-1' });
  expect(reward).toHaveBeenCalledWith({ personId: 2, achievementId: 'played-1' });
  expect(result.account).toMatchObject({
    coins: 5000,
    rating: { personId: 2, rank: 'ROOKIE', rating: 432.125 },
  });
  expect(result.profile.achievements.find((item) => item.id === 'played-1')).toMatchObject({
    claimedAt: '2026-12-21T12:00:00.000Z',
  });
  repo.em.clear();
  expect(
    (await model.profile()).achievements.find((item) => item.id === 'played-1')?.claimedAt
  ).toBe('2026-12-21T12:00:00.000Z');
  expect(await model.claimAchievement({ achievementId: 'played-1' })).toEqual(result);
});

it('recovers a wallet payout whose response was lost without marking a failed claim complete', async () => {
  await model.ratings({ personIds: [2] });
  const earned = new GamingAchievementEntity();
  earned.playerId = 2;
  earned.achievementId = 'played-1';
  earned.unlockedAt = new Date();
  repo.em.persist(earned);
  await repo.em.flush();
  reward.mockRejectedValueOnce(new Error('Response lost after wallet commit'));
  await expect(model.claimAchievement({ achievementId: 'played-1' })).rejects.toThrow(
    'Response lost'
  );
  repo.em.clear();
  expect(
    (await model.profile()).achievements.find((item) => item.id === 'played-1')?.claimedAt
  ).toBeUndefined();
  const result = await model.claimAchievement({ achievementId: 'played-1' });
  expect(result.account.coins).toBe(5000);
  expect(result.profile.achievements.find((item) => item.id === 'played-1')?.claimedAt).toBe(
    '2026-12-21T12:00:00.000Z'
  );
});
afterAll(async () => {
  await repo.destroy();
});

it('migrates frozen rank and exact RP once, without backfilling historical statistics', async () => {
  expect(await model.ratings({ personIds: [2] })).toEqual({
    ratings: [{ personId: 2, rank: 'ROOKIE', rating: 432.125 }],
  });
  expect(claim).toHaveBeenCalledOnce();
  await model.ratings({ personIds: [2] });
  expect(claim).toHaveBeenCalledOnce();
  const profile = await model.profile();
  expect(profile).toMatchObject({
    matches: 0,
    placements: [],
    places: [0, 0, 0, 0],
    windWins: [0, 0, 0, 0],
    riichiWins: 0,
  });
  expect(profile.achievements.some((item) => item.unlockedAt)).toBe(false);
});

it.each([1, 3])(
  "keeps registered players' normal placements, RP and statistics in mixed guest games (guest seat %i)",
  async (seat) => {
    const id = 'mixed-guests-' + seat;
    const game = gamingFixture(id);
    const replaced = game.players[seat].id;
    const guestId = guestIdBoundary - 1;
    game.players[seat] = { id: guestId, name: 'NoName', characterId: 'female1' };
    for (const round of game.rounds) {
      if (round.result.status.type === 'tsumo' && round.result.status.winnerId === replaced)
        round.result.status.winnerId = guestId;
    }
    const data = {
      ...payload(id),
      game: JSON.stringify(game),
      players: game.players.map((player, index) => ({
        personId: player.id,
        startingScore: 25000,
        finalScore: game.scores[index],
      })),
    };
    const result = await model.record(data);
    expect(result.changes).toHaveLength(3);
    expect(result.changes.some((change) => change.personId === guestId)).toBe(false);
    expect(
      claim.mock.calls.every(([request]) => request.personIds.every((personId) => personId > 0))
    ).toBe(true);
    expect(result.changes.find((change) => change.personId === 3)).toMatchObject({
      place: 2,
      before: 432.125,
      after: 442.125,
    });
    expect(await repo.em.count(GamingPlayerEntity, { playerId: guestId })).toBe(0);
    expect(await repo.em.count(GamingSessionPlayerEntity, { playerId: guestId })).toBe(0);
    expect(await model.record(data)).toEqual(result);
  }
);

it('settles pool games with normal human progress and display-only bot changes', async () => {
  const game = gamingFixture('pool-result');
  const bots: Record<number, number> = { 1: -1001, 3: -1002, 4: -1003 };
  game.players = game.players.map((player) =>
    bots[player.id] ? { id: bots[player.id], name: 'Pool bot', characterId: 'female7' } : player
  );
  const data: RecordOnlineSessionPayload = {
    matchId: game.id,
    lobbyId: 0,
    game: JSON.stringify(game),
    players: game.players.map((player, index) => ({
      personId: player.id,
      startingScore: 25000,
      finalScore: game.scores[index],
      ...(player.id < 0 ? { bot: { rank: 'ADVANCED' as const, rating: 500, coins: 1000 } } : {}),
    })),
  };
  coins.mockResolvedValue({
    changes: game.players.map((player, index) => ({
      personId: player.id,
      before: 0,
      after: 0,
      rankBefore: 'NOVICE',
      rankAfter: 'NOVICE',
      place: [3, 1, 2, 4][index],
      coinsBefore: player.id > 0 ? 3000 : 1000,
      coinsAfter: [500, 4500, 1250, 250][index],
    })),
  });
  const settled = await model.record(data);
  expect(settled.changes).toHaveLength(4);
  expect(settled.changes.find((change) => change.personId === 2)).toMatchObject({
    after: 467.125,
    rankAfter: 'ADVANCED',
    place: 1,
    coinsAfter: 4500,
  });
  expect(settled.changes.find((change) => change.personId === -1002)).toMatchObject({
    before: 500,
    after: 510,
    place: 2,
    coinsAfter: 1250,
  });
  expect(settled.changes.find((change) => change.personId === -1001)).toMatchObject({
    after: 485,
    place: 3,
  });
  expect(claim.mock.calls.every(([request]) => request.personIds.every((id) => id === 2))).toBe(
    true
  );
  expect(await repo.em.count(GamingPlayerEntity, { playerId: [-1001, -1002, -1003] })).toBe(0);
  expect(await repo.em.count(GamingSessionPlayerEntity, { playerId: [-1001, -1002, -1003] })).toBe(
    0
  );
  expect(await repo.em.count(GamingAchievementEntity, { playerId: [-1001, -1002, -1003] })).toBe(0);
  expect(await model.profile()).toMatchObject({ matches: 1, places: [1, 0, 0, 0] });
  expect(await model.record(data)).toEqual(settled);
  expect(await model.profile()).toMatchObject({ matches: 1 });
});

it('rejects practice or guest IDs masquerading as ranked pool bots', async () => {
  for (const id of [1, -1, guestIdBoundary - 1]) {
    const data = payload('invalid-pool-' + id);
    data.players[0] = {
      ...data.players[0],
      personId: id,
      bot: { rank: 'NOVICE', rating: 0, coins: 1000 },
    };
    await expect(model.record(data)).rejects.toMatchObject({ code: 'invalid_argument' });
  }
});

it('atomically records ranks, placements, hand statistics and permanent achievements independently of events', async () => {
  const result = await model.record(payload());
  expect(result.changes.find((item) => item.personId === 2)).toMatchObject({
    before: 432.125,
    after: 467.125,
    rankBefore: 'ROOKIE',
    rankAfter: 'ADVANCED',
    place: 1,
    coinsBefore: 3000,
    coinsAfter: 3500,
  });
  repo.em.clear();
  const profile = await model.profile();
  expect(profile).toMatchObject({
    matches: 1,
    rankMin: 300,
    rankMax: 900,
    places: [1, 0, 0, 0],
    windWins: [1, 0, 0, 0],
    damatenWins: 1,
  });
  expect(JSON.parse(profile.bestHand!)).toMatchObject({
    playerId: 2,
    wind: 0,
    yaku: { 32: 1 },
    dora: 4,
  });
  expect(profile.achievements.find((item) => item.id === 'wind-0-1')?.unlockedAt).toBe(
    '2026-11-29T12:00:00.000Z'
  );
  expect(await repo.em.count(EventEntity, {})).toBe(0);
  expect(await repo.em.count(SessionEntity, {})).toBe(0);
});

it('recovers a failed coin settlement without applying ratings or achievements again and rejects conflicting facts', async () => {
  coins.mockRejectedValueOnce(new Error('wallet unavailable'));
  const game = payload();
  await expect(model.record(game)).rejects.toThrow('wallet unavailable');
  repo.em.clear();
  const first = await model.profile();
  await model.record(game);
  repo.em.clear();
  expect(await model.profile()).toEqual(first);
  expect(await repo.em.count(GamingSessionEntity, {})).toBe(1);
  const altered = JSON.parse(game.game!);
  altered.rounds[0].result.status.yaku = { 36: 1 };
  await expect(model.record({ ...game, game: JSON.stringify(altered) })).rejects.toMatchObject({
    msg: expect.stringContaining('different result'),
  });
});

it('recognizes a legacy Frey receipt without importing historical statistics or changing ratings twice', async () => {
  const game = payload();
  const { lobbyId, players } = game;
  claim.mockResolvedValue({
    ratings: players.map(({ personId }) => ({ personId, rating: 432.125, rank: 'ROOKIE' })),
    legacyFingerprint: JSON.stringify({ lobbyId, players }),
    legacyChanges: [],
  });
  await model.record(game);
  const profile = await model.profile();
  expect(profile.rating?.rating).toBe(432.125);
  expect(profile.matches).toBe(0);
  expect(await repo.em.count(GamingSessionPlayerEntity, {})).toBe(0);
});

it('limits placement history to 50 games and winning-hand statistics to 100 while retaining lifetime counters', async () => {
  await model.ratings({ personIds: [2] });
  const player = await repo.em.findOneOrFail(GamingPlayerEntity, { playerId: 2 });
  player.counters.matches = 105;
  player.counters.places = [105, 0, 0, 0];
  const [win] = gamingWins(gamingFixture());
  for (let i = 0; i < 105; i++) {
    const matchId = 'history-' + String(i).padStart(3, '0');
    const finishedAt = new Date(Date.UTC(2026, 0, i + 1));
    repo.em.persist(
      Object.assign(new GamingSessionEntity(), {
        matchId,
        finishedAt,
        fingerprint: 'x',
        changes: [],
      })
    );
    repo.em.persist(
      Object.assign(new GamingSessionPlayerEntity(), {
        matchId,
        playerId: 2,
        finishedAt,
        place: 1,
        score: 45000,
        wins: [
          {
            ...win,
            style: i < 5 ? 'riichi' : i < 10 ? 'open' : 'damaten',
            value: i < 5 ? 8000 : 1000,
          },
        ],
      })
    );
  }
  await repo.em.flush();
  repo.em.clear();
  const profile = await model.profile();
  expect(profile.placements).toHaveLength(50);
  expect(profile.placements[0].number).toBe(56);
  expect(profile.placements.at(-1)?.number).toBe(105);
  expect(profile).toMatchObject({
    matches: 105,
    riichiWins: 0,
    openWins: 5,
    damatenWins: 95,
    places: [105, 0, 0, 0],
  });
  expect(JSON.parse(profile.bestHand!).value).toBe(1000);
});

it('rejects event games, AI participants, malformed completions and unauthorized mutations', async () => {
  await expect(model.record({ ...payload(), lobbyId: 42 })).rejects.toMatchObject({
    msg: expect.stringContaining('common-lobby'),
  });
  const ai = payload();
  ai.players[0].personId = -1;
  await expect(model.record(ai)).rejects.toMatchObject({
    msg: expect.stringContaining('common-lobby'),
  });
  expect(claim).not.toHaveBeenCalled();
  internal.mockReturnValue(false);
  await expect(model.record(payload())).rejects.toMatchObject({
    msg: expect.stringContaining('Internal query'),
  });
  internal.mockReturnValue(true);
  await expect(model.record({ ...payload(), game: '{}' })).rejects.toMatchObject({
    msg: expect.stringContaining('facts do not match'),
  });
  expect(await repo.em.count(GamingSessionEntity, {})).toBe(0);
});
