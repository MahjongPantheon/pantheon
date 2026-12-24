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

import { Session } from 'node:inspector/promises';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { RedisClientMock } from '../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../util/redisSchema';
import { LiveMatch } from '../worker/LiveMatch/LiveMatch';
import { SpectatorFeed } from '../services/spectator/SpectatorFeed';

const players = [1, 2, 3, 4];
const label = process.argv[2] ?? 'capture';
if (!/^[a-zA-Z0-9_-]+$/.test(label)) throw new Error('Use a simple profile label');
const output = resolve('profiles.local', label);

/** Profiles the real serial owner with in-memory JSON persistence; no bot AI or network waits. */
async function workload(games: number, rounds: number) {
  const checksum = createHash('sha256');
  let actions = 0;
  let snapshots = 0;
  for (let game = 0; game < games; game++) {
    const redis = new RedisClientMock();
    const matchId = `00000000-0000-4000-8000-${String(game).padStart(12, '0')}`;
    const match = new LiveMatch(
      redis,
      matchId,
      { players, lobbyId: 0 },
      { seed: `owner-profile-${game}`, timing: { turnMs: 120_000, roundResultsMs: 120_000 } }
    );
    match.setSpectatorFeed(
      new SpectatorFeed(
        redis,
        matchId,
        0,
        players.map((id) => ({ id, name: String(id) })),
        300
      )
    );
    const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    const seen = new Set<number>();
    let completedRounds = 0;
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(matchId), (update) => {
      if (update.type === 'snapshot') snapshots++;
      if (update.type === 'action' && update.player !== undefined && update.action.requestId) {
        requests.set(
          update.player,
          update.action as EgressActionRequiringResponse & { requestId: number }
        );
      }
    });
    await match.connect();
    try {
      for (const player of players)
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      while (completedRounds < rounds) {
        let progressed = false;
        for (const [player, request] of requests) {
          if (seen.has(request.requestId)) continue;
          seen.add(request.requestId);
          let reaction: PlayerIngressReaction;
          if (request.type === 'egress_tileTaken') {
            if (request.player !== player) continue;
            reaction = request.status.canTsumo
              ? { type: 'declareTsumo', player }
              : { type: 'discardTile', player, tile: request.status.takenTile };
          } else if (request.type === 'egress_endOfRoundConfirmation') {
            if (player === players[0]) {
              completedRounds++;
              checksum.update(
                JSON.stringify({
                  outcome: request.status,
                  scores: match.engine.state.scores,
                  round: match.engine.state.currentRound,
                  discards: match.engine.state.roundState.discards,
                })
              );
              if (completedRounds === rounds) break;
            }
            reaction = { type: 'confirm', player };
          } else reaction = { type: 'pass', player };
          await match.receive({ type: 'reaction', player, requestId: request.requestId, reaction });
          actions++;
          progressed = true;
        }
        if (!progressed && completedRounds < rounds)
          throw new Error('Seeded owner stopped progressing');
        if (actions > 100_000) throw new Error('Workload action limit exceeded');
      }
    } finally {
      await match.close();
    }
  }
  return { actions, snapshots, checksum: checksum.digest('hex') };
}

async function main() {
  await mkdir(output, { recursive: true });
  await workload(1, 1);
  const session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.setSamplingInterval', { interval: 1000 });
  try {
    for (let run = 0; run < 3; run++) {
      const cpu = process.cpuUsage();
      const started = performance.now();
      await session.post('Profiler.start');
      const work = await workload(8, 4);
      const { profile } = await session.post('Profiler.stop');
      const elapsedMs = performance.now() - started;
      const used = process.cpuUsage(cpu);
      const summary = { run, elapsedMs, cpuMs: (used.user + used.system) / 1000, ...work };
      await writeFile(resolve(output, `owner-${run}.cpuprofile`), JSON.stringify(profile));
      await writeFile(resolve(output, `owner-${run}.json`), JSON.stringify(summary, null, 2));
      console.log(JSON.stringify(summary));
    }
  } finally {
    session.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
