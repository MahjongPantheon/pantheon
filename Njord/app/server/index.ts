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

import { attachConnections } from './attachConnections';
import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';
import process from 'node:process';
import http from 'node:http';
import { Server } from 'socket.io';
import { serverParser as parser } from '../util/socketParser';
import { setupMaster, setupWorker } from '@socket.io/sticky';
import { createAdapter, setupPrimary } from '@socket.io/cluster-adapter';
import { RedisClient } from '../util/RedisClient';
import { FreyClient } from '../services/frey/FreyClient';
import { PantheonClient } from '../services/mimir/PantheonClient';
import { huginLog } from '../util/huginLog';
import { startMessageRateReporter, startSocketMessageMeter } from './messageRate';
import { replayExport } from './replayExport';
import { tournamentUpdates } from './tournamentUpdates';

const NUM_CPU = Math.max(
  1,
  Number(process.env.NJORD_WORKERS ?? Math.min(availableParallelism(), 4))
);

export function runServer(env: Record<string, string>) {
  if (cluster.isPrimary) {
    console.log(`[srv] Primary process ${process.pid} is running`);
    const messageRate = startMessageRateReporter(env);
    cluster.on('message', (_worker, message) => messageRate.record(message));

    /**
     * Creating http-server for the master.
     * All the child workers will share the configured Socket.IO listener
     */
    const httpServer = http.createServer();
    httpServer.listen(Number(env.NJORD_PORT ?? 4013), '0.0.0.0');

    // Setting up stick session
    setupMaster(httpServer, {
      loadBalancingMethod: 'least-connection',
    });

    // Setting up communication between workers and primary
    setupPrimary();
    cluster.setupPrimary({
      serialization: 'advanced',
    });

    // Fork workers.
    for (let i = 0; i < NUM_CPU; i++) {
      cluster.fork();
    }

    cluster.on('exit', (worker) => {
      console.log(`[srv] worker ${worker.process.pid} died`);
    });

    // Gracefully restart all workers
    process.on('SIGHUP', () => {
      if (!cluster.workers) {
        return;
      }

      const existingWorkers = cluster.workers;

      // Fork new workers.
      for (let i = 0; i < NUM_CPU; i++) {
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
    let updates: http.RequestListener | undefined;
    const replay = replayExport();
    const httpServer = http.createServer((request, response) => {
      if (request.url?.startsWith('/v2/')) {
        if (!updates) {
          response.writeHead(503).end();
          return;
        }
        updates(request, response);
      } else replay(request, response);
    });
    const io = new Server<ServerSideClientToServerListeners, ServerSideServerToClientPayloads>(
      httpServer,
      {
        parser,
        cors: {
          origin: new RegExp('^.*' + process.env.ROOT_HOST + '$'),
          methods: ['GET', 'POST'],
        },
      }
    );
    io.adapter(createAdapter());
    const stopMessageMeter = startSocketMessageMeter(io, (sample) => {
      if (process.connected) process.send?.(sample, () => {});
    });
    process.on('message', (message) => {
      if (message === 'shutdown') stopMessageMeter();
    });
    // Setting up worker connection with the primary thread.
    setupWorker(io);

    try {
      const freyClient = new FreyClient(env);
      const redis = new RedisClient(
        env.REDIS_USERNAME ?? 'redis',
        env.REDIS_PASSWORD ?? 'redispass',
        env.REDIS_HOST ?? 'redis.pantheon.internal',
        parseInt(env.REDIS_PORT ?? '6379', 10)
      );

      redis.connect().then(() => {
        updates = tournamentUpdates(redis, env.INTERNAL_QUERY_SECRET ?? '', async (lobby) => {
          const sockets = await io.in('chat-lobby:' + lobby).fetchSockets();
          return sockets.map((socket) => socket.data.lobbyPlayerId as number);
        });
        attachConnections(io, redis, freyClient, new PantheonClient(env));
      });
    } catch (e) {
      huginLog('server', e as Error, 'Base server process; worker died');
    }
  }
}
