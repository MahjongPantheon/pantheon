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

import dotenv from 'dotenv';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import { serverParser as parser } from '../util/socketParser';
import { RedisClient } from '../util/RedisClient';
import { attachConnections } from '../server/attachConnections';
import { GameWorker } from '../worker/GameWorker';
import { factory } from '../worker/GameManager/factory';
import { LiveMatch, type LiveMatchInfo } from '../worker/LiveMatch/LiveMatch';
import { chooseReaction, type PlayerView } from '../players/strategy';
import { makeScenario, type Scenario } from './multiplayerScenarios';
import type { Ruleset } from '../rulesets/Ruleset';
import { rulesets } from '../rulesets/Rulesets';
import type { TimingOptions } from '../worker/LiveMatch/DecisionClocks';
import { completeEventSession } from './completeEventSession';
import { readFile } from 'node:fs/promises';
import { liveGameInfo, gameData, playerInGame } from '../util/redisSchema';
import { SpectatorFeed } from '../services/spectator/SpectatorFeed';
import { loadBotPool } from '../players/botPool';
import { RustBotWorker } from '../players/RustBotWorker';
import { publicPoolBot } from '../../../Common/botPool';
import { QuickAuthorize } from 'tsclients/proto/frey.pb';

async function main() {
  console.log('NJORD_MULTIPLAYER_PID', process.pid);
  // This executable is never imported by a production entry point.
  dotenv.config({ path: '.env.development', quiet: true });
  const namespace = `njord-test:${randomUUID()}:`;
  const redis = new RedisClient(
    process.env.REDIS_USERNAME ?? 'redis',
    process.env.REDIS_PASSWORD ?? 'redispass',
    process.env.REDIS_HOST ?? 'redis.pantheon.internal',
    Number(process.env.REDIS_PORT ?? 6379),
    namespace
  );
  await redis.connect();
  const setups = new Map<
    number,
    { scenario?: Scenario; seed?: string; timing?: Partial<TimingOptions>; spectatorDelay?: number }
  >();
  const matches: LiveMatch[] = [];
  class TestWorker extends GameWorker {
    protected override _assignStartingSeats(players: number[]) {
      // These scenarios arrange the dealer and caller by physical seat.
      return [...players];
    }
    protected override _createLiveMatch(id: string, info: LiveMatchInfo, ruleset?: Ruleset) {
      const setup = setups.get(info.lobbyId);
      const match = new LiveMatch(redis, id, info, {
        bots:
          info.poolBots?.map((bot) => new RustBotWorker(bot.id, bot.policy, bot.responseDelayMs)) ??
          (info.friendly ? info.botPlayers?.map((botId) => new RustBotWorker(botId)) : undefined),
        seed: setup?.seed ?? 'multiplayer-2026',
        ruleset: ruleset ?? rulesets.get('Tenhou'),
        // Visual-inspection cases need time to inspect four canvases. Timer cases opt into real defaults.
        timing: setup?.timing ?? { turnMs: 120_000, reserveMs: 20_000, roundResultsMs: 120_000 },
      });
      if (setup?.spectatorDelay !== undefined)
        match.setSpectatorFeed(
          new SpectatorFeed(
            redis,
            id,
            info.lobbyId,
            info.players.map((player) => ({ id: player, name: `Player ${player}` })),
            setup.spectatorDelay
          )
        );
      if (setup?.scenario) {
        const next = match.engine.nextRound.bind(match.engine);
        let first = true;
        match.engine.nextRound = () => {
          const round = first ? makeScenario(setup.scenario!, match.engine.state) : undefined;
          first = false;
          next(round);
        };
      }
      matches.push(match);
      return match;
    }
  }
  const pool = loadBotPool({});
  const worker = new TestWorker(
    redis,
    factory,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    pool
  );
  const stopLobby = await worker.listenForLobbyEvents();
  const stopMatchmaking = await worker.listenForMatchmakingRequests();
  const io = new Server({ parser, cors: { origin: '*' } });
  const http = createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.end();
      return;
    }
    try {
      const parts: Buffer[] = [];
      for await (const part of req) parts.push(part);
      const data = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : {};
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/setup') {
        setups.set(data.lobby, data);
        res.end(JSON.stringify({ namespace }));
      } else if (req.url === '/completeEvent') {
        res.end(JSON.stringify(await completeEventSession(redis, data.eventId, data.players)));
      } else if (req.url === '/completeRanked') {
        res.end(JSON.stringify(await completeEventSession(redis, 0, data.players, true)));
      } else if (req.url === '/completeFriendly') {
        res.end(
          JSON.stringify(await completeEventSession(redis, 0, data.players, false, undefined, true))
        );
      } else if (req.url === '/completePractice') {
        if (!Number.isInteger(data.player) || data.player <= 0)
          throw new Error('Registered fixture player required');
        res.end(
          JSON.stringify(
            await completeEventSession(
              redis,
              0,
              [data.player, -1, -2, -3],
              false,
              undefined,
              false,
              true
            )
          )
        );
      } else if (req.url === '/completePoolRanked') {
        if (!Number.isInteger(data.player) || data.player <= 0)
          throw new Error('Registered fixture player required');
        const bots = pool.bots.slice(0, 3);
        const result = await completeEventSession(
          redis,
          0,
          [data.player, ...bots.map((bot) => bot.id)],
          true,
          bots
        );
        res.end(JSON.stringify({ ...result, poolBots: bots.map(publicPoolBot) }));
      } else if (req.url === '/tenhou6') {
        res.end(
          await readFile(
            new URL('../../../Common/replay/testdata/usual.json', import.meta.url),
            'utf8'
          )
        );
      } else if (req.url === '/decision') {
        res.end(JSON.stringify(chooseReaction(data.player, data.view as PlayerView, data.action)));
      } else if (req.url === '/finish') {
        const match = matches.find((item) => item.gameId === data.matchId);
        if (!match) throw new Error('Unknown match');
        // Fixture-only completion, retaining the real owner, feed and socket path.
        match.engine.state.sessionFinished = true;
        match.engine.nextRound();
        await match.close();
        res.end('{}');
      } else if (req.url === '/close') {
        const index = matches.findIndex((match) => match.gameId === data.matchId);
        if (index >= 0) await matches.splice(index, 1)[0].close();
        res.end('{}');
      } else if (req.url === '/disconnect') {
        if (!Number.isSafeInteger(data.player)) throw new Error('Fixture player required');
        let disconnected = 0;
        for (const socket of io.sockets.sockets.values()) {
          if (socket.data.lobbyPlayerId === data.player) {
            socket.disconnect(true);
            disconnected++;
          }
        }
        res.end(JSON.stringify({ disconnected }));
      } else if (req.url === '/matchStatus') {
        if (typeof data.matchId !== 'string' || !Number.isSafeInteger(data.player))
          throw new Error('Match and player required');
        const [info, saved, playerGame] = await Promise.all([
          redis.get(liveGameInfo(data.matchId), null),
          redis.get(gameData(data.matchId), null),
          redis.get(playerInGame(data.player), null),
        ]);
        res.end(JSON.stringify({ active: info !== null, saved: saved !== null, playerGame }));
      } else if (req.url === '/health') res.end(JSON.stringify({ ready: true, namespace }));
      else if (req.url === '/state')
        res.end(
          JSON.stringify(matches.map((match) => ({ id: match.gameId, state: match.engine.state })))
        );
      else {
        res.statusCode = 404;
        res.end('{}');
      }
    } catch (error) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: String(error) }));
    }
  });
  io.attach(http);
  attachConnections(io, redis, {
    authorize: async (id, token) =>
      Number.isInteger(id) &&
      id > 0 &&
      (token === `test-player-${id}` ||
        (
          await QuickAuthorize(
            { personId: id, authToken: token },
            {
              prefix: '/v2',
              baseURL: process.env.FREY_URL_INTERNAL ?? 'http://frey.pantheon.internal',
            }
          )
        ).authSuccess),
  });
  await new Promise<void>((resolve) => {
    http.listen(0, '0.0.0.0', resolve);
  });
  const address = http.address();
  if (!address || typeof address === 'string') throw new Error('No listener');
  console.log(
    `NJORD_MULTIPLAYER_READY http://njord.pantheon.internal:${address.port} ${process.pid}`
  );
  let closing = false;
  async function close() {
    if (closing) return;
    closing = true;
    await Promise.all(matches.map((match) => match.close()));
    await stopLobby();
    await stopMatchmaking();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    await redis.clearNamespace();
    await redis.disconnect();
  }
  process.on('SIGTERM', () => void close());
  process.on('SIGINT', () => void close());
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
