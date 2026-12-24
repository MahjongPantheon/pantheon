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

import type { Tsumo } from '../../../Common/gaming/types.js';
import { randomInt, randomUUID } from 'node:crypto';
import { MikroORM } from '@mikro-orm/postgresql';
import config from '../mikro-orm.config.js';
import { createWorkerRepository } from './workerRepository.js';
import { gamingFixture } from './gamingFixture.js';
import { GamingModel } from '../models/GamingModel.js';
import { Model } from '../models/Model.js';
import {
  GamingPlayerEntity,
  GamingSessionEntity,
  GamingSessionPlayerEntity,
  GamingAchievementEntity,
} from '../entities/Gaming.entity.js';

const orm = await MikroORM.init(config());
const base = randomInt(10000000, 100000000);
const ids = [base, base + 1, base + 2, base + 3];
const prefix = randomUUID();
const repositories = await Promise.all(
  [0, 1].map(() =>
    createWorkerRepository(orm, { 'x-current-person-id': String(ids[1]), 'x-auth-token': 'test' })
  )
);
const models = repositories.map((repo) => {
  vi.spyOn(repo.meta, 'isInternalQuery', 'get').mockReturnValue(true);
  vi.spyOn(repo.frey, 'ClaimGamingAccounts').mockImplementation(async ({ personIds }) => ({
    ratings: personIds.map((personId) => ({ personId, rating: 99.999, rank: 'NOVICE' })),
    legacyChanges: [],
  }));
  vi.spyOn(repo.frey, 'RecordGamingCoins').mockResolvedValue({ changes: [] });
  return Model.getModel(repo, GamingModel);
});
function payload(suffix: string) {
  const game = gamingFixture(prefix + suffix);
  game.players = ids.map((id) => ({ id, name: 'NoName' }));
  const status = game.rounds[0].result.status as Tsumo;
  status.winnerId = ids[1];
  game.rounds[0].result.revealedHands = { [ids[1]]: { hand: [19, 55], winningTile: 91 } };
  return {
    matchId: game.id,
    lobbyId: 0,
    game: JSON.stringify(game),
    players: ids.map((personId, seat) => ({
      personId,
      startingScore: 25000,
      finalScore: game.scores[seat],
    })),
  };
}
afterAll(async () => {
  const em = orm.em.fork();
  await em.nativeDelete(GamingAchievementEntity, { playerId: ids });
  await em.nativeDelete(GamingSessionPlayerEntity, { playerId: ids });
  await em.nativeDelete(GamingSessionEntity, { matchId: { $like: prefix + '%' } });
  await em.nativeDelete(GamingPlayerEntity, { playerId: ids });
  await repositories[0].destroy();
});

it('serializes lazy migration, duplicate delivery and overlapping completed games across independent PostgreSQL connections', async () => {
  const first = payload('-first');
  const [a, b] = await Promise.all(models.map((model) => model.record(first)));
  expect(b).toEqual(a);
  await Promise.all([models[0].record(payload('-second')), models[1].record(payload('-third'))]);
  repositories.forEach((repo) => repo.em.clear());
  const profile = await models[0].profile();
  expect(profile).toMatchObject({
    matches: 3,
    rating: { rank: 'ROOKIE', rating: 204.999 },
    places: [3, 0, 0, 0],
    windWins: [3, 0, 0, 0],
  });
  expect(profile.placements).toHaveLength(3);
  expect(
    profile.achievements.filter((item) => item.id === 'played-1' && item.unlockedAt)
  ).toHaveLength(1);
  expect(await orm.em.fork().count(GamingSessionPlayerEntity, { playerId: ids })).toBe(12);
});
