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
import type { MikroORM } from '@mikro-orm/core';
import { playerInfo } from '../helpers/cache/schema.js';
import { Model } from '../models/Model.js';
import { PlayerModel } from '../models/PlayerModel.js';
import { createWorkerRepository } from './workerRepository.js';

const orm = { em: { fork: () => ({}) } } as unknown as MikroORM;

afterEach(() => vi.restoreAllMocks());

it('loads uncached cron players from the Frey mock without calling external services', async () => {
  const transport = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected HTTP'));
  const repo = await createWorkerRepository(orm);
  const playerId = 987654321;
  await repo.cache.client.remove(playerInfo(playerId));

  const players = await Model.getModel(repo, PlayerModel).findById([playerId]);

  expect(players).toEqual([expect.objectContaining({ id: playerId, title: `title${playerId}` })]);
  expect(await repo.cache.client.get(playerInfo(playerId))).toEqual(
    expect.objectContaining({ id: playerId })
  );
  expect(transport).not.toHaveBeenCalled();
});
