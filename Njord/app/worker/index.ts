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

import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';
import process from 'node:process';
import { GameWorker } from './GameWorker';
import { factory } from './GameManager/factory';
import { RedisClient } from '../util/RedisClient';
import { PantheonClient } from '../services/mimir/PantheonClient';
import { EventSessions } from '../services/mimir/EventSessions';
import { GamingSessions } from '../services/mimir/GamingSessions';
import { ReplayFiles, replayProfiles } from '../services/replay/ReplayFiles';
import { TournamentCoordinator } from '../services/mimir/TournamentCoordinator';
import { CharacterChallenges } from '../services/frey/CharacterChallenges';
import { loadBotPool } from '../players/botPool';

const numCPUs = Math.max(
  1,
  Number(process.env.NJORD_WORKERS ?? Math.min(availableParallelism(), 4))
);

export function runWorker(env: Record<string, string>) {
  if (cluster.isPrimary) {
    console.log(`[wrk] Primary process ${process.pid} is running`);

    // Fork workers.
    for (let i = 0; i < numCPUs; i++) {
      cluster.fork();
    }

    cluster.on('exit', (worker) => {
      console.log(`[wrk] worker ${worker.process.pid} died`);
    });

    // Gracefully restart all workers
    process.on('SIGHUP', () => {
      if (!cluster.workers) {
        return;
      }

      const existingWorkers = cluster.workers;

      // Fork new workers.
      for (let i = 0; i < numCPUs; i++) {
        cluster.fork();
      }

      Object.values(existingWorkers).forEach((worker) => {
        if (!worker) {
          return;
        }
        worker.send('shutdown');
        setTimeout(() => {
          worker.kill();
        }, 1000);
      });
    });
  } else {
    const client = new RedisClient(
      env.REDIS_USERNAME ?? 'redis',
      env.REDIS_PASSWORD ?? 'redispass',
      env.REDIS_HOST ?? 'redis.pantheon.internal',
      parseInt(env.REDIS_PORT ?? '6379', 10)
    );
    client.connect().then(async () => {
      const events = new PantheonClient(env);
      const sessions = new EventSessions(client, events);
      const replays = new ReplayFiles(client, replayProfiles(env));
      const ratings = new GamingSessions(env, client);
      const challenges = new CharacterChallenges(env, client);
      const worker = new GameWorker(
        client,
        factory,
        events,
        sessions,
        ratings,
        replays,
        replayProfiles(env),
        challenges,
        loadBotPool(env)
      );
      const stopListeners = [
        await new TournamentCoordinator(client, events, (eventId, table) =>
          worker.startTournamentTable(eventId, table)
        ).start(),
        ratings.start(),
        challenges.start(),
        sessions.start(),
        replays.start(),
        await worker.listenForLobbyEvents(),
        await worker.listenForMatchmakingRequests(),
        await worker.listenForStatusChanges(),
        await worker.listenForEvents(),
      ];
      process.on('message', (msg: string) => {
        if (msg === 'shutdown') {
          Promise.all(stopListeners.map((listener) => listener()));
          console.log(`[wrk] Worker ${process.pid} exited`);
        }
      });

      console.log(`[wrk] Worker ${process.pid} started`);
    });
  }
}
