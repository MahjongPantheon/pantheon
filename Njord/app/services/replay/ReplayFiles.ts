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

import { mkdir, open, rename, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { GetPersonalInfo, GetPlayerCharacters } from 'tsclients/proto/frey.pb';
import { guestName, guestCharacter, isGuestId } from '../../../../Common/guests';
import { isPracticeBotId, practiceBotName } from '../../../../Common/botPool';
import type { ClientConfiguration } from 'twirpscript';
import type { IRedisClient } from '../../util/RedisClient';
import { encodeTenhou6 } from '../../../../Common/replay/encode';
import { replayIdPattern, type ReplayGame } from '../../../../Common/replay/model';
import { MatchOutbox } from '../MatchOutbox';
import { GamingSessions } from '../mimir/GamingSessions';
import { migrateReplays, replayDirectory, replayPath } from './ReplayStorage';

export const pendingReplays = 'njord:completed_replays';

export function replayLink(
  id: string,
  base = process.env.SKADI_URL ?? 'http://skadi.pantheon.local'
) {
  return new URL(`/replay/${id}`, base).href;
}

/** Completion jobs survive consumer replacement; only complete JSON files become public. */
export class ReplayFiles {
  private running?: Promise<void>;
  private readonly files: MatchOutbox<ReplayGame>;
  constructor(
    redis: IRedisClient,
    private readonly profiles: (ids: number[]) => Promise<ReplayGame['players']>,
    private readonly directory = replayDirectory
  ) {
    this.files = new MatchOutbox(redis, pendingReplays, (id, game) => this.save(id, game));
  }

  async enqueue(game: ReplayGame) {
    if (!replayIdPattern.test(game.id)) throw new Error('Invalid replay identifier');
    await this.files.enqueue(game.id, game);
  }

  flush(): Promise<void> {
    this.running ??= this.files.flush().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async save(id: string, queued: ReplayGame & { publishAfter?: number }) {
    // Older workers attached the spectator deadline to queued jobs.
    const game = { ...queued };
    delete game.publishAfter;
    let temporary: string | undefined;
    try {
      if (!replayIdPattern.test(id) || game.id !== id) throw new Error('Invalid queued replay');
      const people = await this.profiles(
        game.players.filter((player) => player.id > 0).map((player) => player.id)
      );
      game.players = game.players.map((player) => {
        const profile = people.find((person) => person.id === player.id);
        return profile
          ? { ...player, ...profile, onlineRating: player.onlineRating ?? profile.onlineRating }
          : player;
      });
      const target = replayPath(id, this.directory);
      await mkdir(dirname(target), { recursive: true });
      temporary = join(dirname(target), `.${id}.${randomUUID()}.tmp`);
      const handle = await open(temporary, 'wx', 0o644);
      try {
        await handle.writeFile(JSON.stringify(encodeTenhou6(game)) + '\n');
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(temporary, target);
      temporary = undefined;
    } finally {
      if (temporary) await unlink(temporary).catch(() => {});
    }
  }

  start() {
    // Migration is independent of queued delivery: an old conflicting file
    // must not prevent new completed games from being saved.
    const migration = migrateReplays(this.directory).catch(console.error);
    const run = () => {
      void this.flush().catch(console.error);
    };
    run();
    const timer = setInterval(run, 5000);
    timer.unref?.();
    return async () => {
      clearInterval(timer);
      await migration;
    };
  }
}

export function replayProfiles(env: Record<string, string | undefined>) {
  const gaming = new GamingSessions(env);
  const configuration: ClientConfiguration = {
    prefix: '/v2',
    baseURL: env.FREY_URL_INTERNAL ?? 'http://frey.pantheon.internal',
    rpcTransport: (url, options) =>
      fetch(url, {
        ...options,
        headers: { ...options.headers, 'X-Internal-Query-Secret': env.INTERNAL_QUERY_SECRET ?? '' },
        signal: AbortSignal.timeout(10_000),
      }),
  };
  return async (ids: number[]): Promise<ReplayGame['players']> => {
    const guestProfiles = ids
      .filter(isGuestId)
      .map((id) => ({ id, name: guestName, characterId: guestCharacter, bondUnlocked: false }));
    guestProfiles.push(
      ...ids.filter(isPracticeBotId).map((id) => ({
        id,
        name: practiceBotName(id)!,
        characterId: 'charbot',
        bondUnlocked: false,
      }))
    );
    ids = ids.filter((id) => id > 0);
    if (!ids.length) return guestProfiles;
    const [people, characters, ratings] = await Promise.all([
      GetPersonalInfo({ ids }, configuration),
      GetPlayerCharacters({ personIds: ids }, configuration),
      gaming.getRatings(ids),
    ]);
    return [
      ...guestProfiles,
      ...people.people.map((person) => {
        const character = characters.players.find((player) => player.personId === person.id);
        return {
          id: person.id,
          name: person.nickname?.length ? person.nickname : 'NoName',
          bondUnlocked: character?.bondUnlocked ?? false,
          onlineRating: ratings.find((rating) => rating.personId === person.id),
          characterId: character
            ? character.characterId + (character.bondOutfit ? '_bond' : '')
            : undefined,
        };
      }),
    ];
  };
}
