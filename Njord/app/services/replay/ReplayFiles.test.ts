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

import { availableStickers } from '../../../../Common/stickers';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';
import { parseTenhou6 } from '../../../../Common/replay/parse';
import { RedisClientMock } from '../../util/RedisClient';
import { ReplayFiles, pendingReplays, replayProfiles } from './ReplayFiles';
import { replayPath } from './ReplayStorage';
import { PersonEx } from 'tsclients/proto/atoms.pb';
import {
  PersonsGetPersonalInfoResponse,
  GetPlayerCharactersResponse,
  GetOnlineRatingsResponse,
} from 'tsclients/proto/frey.pb';

it('records online ranks with nicknames and NoName instead of full profile names', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
    async (url) =>
      new Response(
        String(url).endsWith('/GetPersonalInfo')
          ? new Uint8Array(
              PersonsGetPersonalInfoResponse.encode(
                PersonsGetPersonalInfoResponse.initialize({
                  people: [
                    { id: 1, title: 'Full Name', nickname: '雀士' },
                    { id: 2, title: 'Another Full Name', nickname: '' },
                    { id: 3, title: 'Legacy Full Name' },
                  ].map((person) => PersonEx.initialize(person)),
                })
              )
            )
          : String(url).endsWith('/GetGamingRatings')
            ? new Uint8Array(
                GetOnlineRatingsResponse.encode({
                  ratings: [
                    { personId: 3, rank: 'NOVICE', rating: 0 },
                    { personId: 1, rank: 'ROOKIE', rating: 123.5 },
                  ],
                })
              )
            : new Uint8Array(
                GetPlayerCharactersResponse.encode({
                  players: [
                    { personId: 1, characterId: 'female2', bondOutfit: true, bondUnlocked: true },
                  ],
                })
              ),
        { headers: { 'Content-Type': 'application/protobuf' } }
      )
  );
  try {
    expect(await replayProfiles({})([1, 2, 3])).toEqual([
      {
        id: 1,
        name: '雀士',
        characterId: 'female2_bond',
        bondUnlocked: true,
        onlineRating: { personId: 1, rank: 'ROOKIE', rating: 123.5 },
      },
      { id: 2, name: 'NoName', characterId: undefined, bondUnlocked: false },
      {
        id: 3,
        name: 'NoName',
        characterId: undefined,
        bondUnlocked: false,
        onlineRating: { personId: 3, rank: 'NOVICE', rating: 0 },
      },
    ]);
  } finally {
    fetchMock.mockRestore();
  }
});

it('publishes previously queued replays immediately even with a pending spectator deadline', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'njord-delayed-replays-'));
  const redis = new RedisClientMock();
  const game = parseTenhou6(
    JSON.parse(
      readFileSync(
        new URL('../../../../Common/replay/testdata/usual.json', import.meta.url),
        'utf8'
      )
    )
  );
  game.id = '00000000-0000-4000-8000-000000000002';
  const profiles = vi.fn(async () => game.players);
  try {
    await redis.hSet(pendingReplays, game.id, { ...game, publishAfter: Date.now() + 300_000 });
    const files = new ReplayFiles(redis, profiles, directory);
    await files.flush();
    expect(await readdir(directory)).toEqual(['00']);
    expect(await readdir(join(directory, '00'))).toEqual([game.id + '.json']);
    const saved = JSON.parse(await readFile(replayPath(game.id, directory), 'utf8'));
    expect(saved.pantheon).not.toHaveProperty('publishAfter');
    expect(saved.pantheon.id).toBe(game.id);
    expect(await redis.hGetAll(pendingReplays)).toEqual({});
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('publishes one complete JSON and retries failed jobs after consumer replacement', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'njord-replays-'));
  const redis = new RedisClientMock();
  const game = parseTenhou6(
    JSON.parse(
      readFileSync(
        new URL('../../../../Common/replay/testdata/usual.json', import.meta.url),
        'utf8'
      )
    )
  );
  game.id = '00000000-0000-4000-8000-000000000001';
  game.players[0].onlineRating = { personId: 1, rank: 'ROOKIE', rating: 123.5 };
  const sticker = {
    id: 'archived-sticker',
    player: game.players[0].id,
    stickerId: availableStickers({ characterId: 'female1', bondUnlocked: false })[0].id,
  };
  game.rounds[0].stickers = [{ cursor: 1, sticker }];
  const profiles = vi
    .fn()
    .mockRejectedValueOnce(new Error('Frey offline'))
    .mockResolvedValue([
      {
        id: 1,
        name: 'Recorded player',
        onlineRating: { personId: 1, rank: 'MASTER', rating: 1500 },
      },
    ]);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await redis.hSet(pendingReplays, game.id, game);
    await new ReplayFiles(redis, profiles, directory).flush();
    expect(await readdir(directory)).toEqual([]);
    expect(Object.keys(await redis.hGetAll(pendingReplays))).toEqual([game.id]);
    const replacement = new ReplayFiles(redis, profiles, directory);
    await replacement.flush();
    expect(await readdir(directory)).toEqual(['00']);
    expect(await readdir(join(directory, '00'))).toEqual([`${game.id}.json`]);
    const saved = JSON.parse(await readFile(replayPath(game.id, directory), 'utf8'));
    expect(saved.name[0]).toBe('Recorded player');
    expect(saved.log).toHaveLength(game.rounds.length);
    expect(saved.pantheon.id).toBe(game.id);
    expect(saved.pantheon.players[0].onlineRating).toEqual(game.players[0].onlineRating);
    expect(parseTenhou6(saved).rounds[0].stickers).toEqual([{ cursor: 1, sticker }]);
    saved.pantheon.rounds[0].stickers[0].cursor = -1;
    expect(() => parseTenhou6(saved)).toThrow('Invalid replay stickers');
    expect(await redis.hGetAll(pendingReplays)).toEqual({});
    await replacement.flush();
    expect(profiles).toHaveBeenCalledTimes(2);
  } finally {
    log.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});
