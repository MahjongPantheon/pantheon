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

import { randomUUID } from 'node:crypto';
import type { PantheonSessionPayload } from 'tsclients/proto/mimir.pb';
import { LiveMatch } from '../worker/LiveMatch/LiveMatch';
import { ThoughtfulPlayer } from '../players/ThoughtfulPlayer';
import { chooseReaction } from '../players/strategy';
import type { IRedisClient } from '../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../util/redisSchema';
import { PantheonClient } from '../services/mimir/PantheonClient';
import { EventSessions } from '../services/mimir/EventSessions';
import { SpectatorFeed, SpectatorReader } from '../services/spectator/SpectatorFeed';
import { eventRuleset } from '../services/mimir/eventRuleset';
import { GamingSessions } from '../services/mimir/GamingSessions';
import type { OnlineRatingChange } from 'tsclients/proto/frey.pb';
import { ReplayFiles, replayProfiles, replayLink } from '../services/replay/ReplayFiles';
import type { PoolBot } from '../players/botPool';
import { isPracticeBotId } from '../../../Common/botPool';
import { RustBotWorker } from '../players/RustBotWorker';

/** Development fixture: play the real engine quickly, then use the production durable importer. */
export async function completeEventSession(
  redis: IRedisClient,
  eventId: number,
  ids: number[],
  ranked = false,
  poolBots?: PoolBot[],
  friendly = false,
  practice = false
) {
  const client = new PantheonClient(process.env);
  let recording: ReturnType<PantheonClient['record']> | undefined;
  const sessions = new EventSessions(redis, {
    config: client.config.bind(client),
    record(data) {
      recording = client.record(data);
      return recording;
    },
  });
  const replays = new ReplayFiles(redis, replayProfiles(process.env));
  const rules = eventId ? eventRuleset(await client.config(eventId, ids)) : undefined;
  let payload: PantheonSessionPayload | undefined;
  let ratingChanges: OnlineRatingChange[] | undefined;
  const ratings = new GamingSessions(process.env, redis);
  const match = new LiveMatch(
    redis,
    randomUUID(),
    {
      lobbyId: eventId,
      players: ids,
      ...(friendly ? { friendly: true, botPlayers: ids.filter(isPracticeBotId) } : {}),
      ...(practice
        ? { human: ids.find((id) => id > 0)!, botPlayers: ids.filter(isPracticeBotId) }
        : {}),
      ...(poolBots ? { poolBots, botPlayers: poolBots.map((bot) => bot.id) } : {}),
    },
    {
      ruleset: rules,
      bots: practice
        ? ids
            .filter(isPracticeBotId)
            .map((id) => new RustBotWorker(id, { lookahead: 1 }, { min: 0, max: 0 }))
        : undefined,
      seed: 'multiplayer-2026',
      onReplayCompleted: (game) => replays.enqueue(game),
      onCompleted: async (data) => {
        payload = data;
        await sessions.enqueue(data);
      },
      onRankedCompleted:
        ranked || friendly || practice
          ? async (data) => {
              ratingChanges = await ratings.record(data);
              return ratingChanges;
            }
          : undefined,
    }
  );
  if (eventId) {
    match.setSpectatorFeed(
      new SpectatorFeed(
        redis,
        match.gameId,
        eventId,
        ids.map((id) => ({ id, name: 'Player ' + id })),
        300
      )
    );
  }
  const players = new Map(ids.map((id) => [id, new ThoughtfulPlayer(id)]));
  const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  const actions = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  const session = { ended: false };
  const stop = await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    if (update.type === 'ended') session.ended = true;
    if (update.type === 'snapshot') {
      const player = update.player!;
      players.get(player)!.snapshot(update.snapshot);
      requests.delete(player);
      const action = actions.get(player);
      if (action && update.snapshot.timing?.clocks[player]?.requestId === action.requestId)
        requests.set(player, action);
    }
    if (update.type === 'action' && update.action.requestId)
      actions.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
  });
  await match.connect();
  try {
    for (const player of ids.filter((id) => !practice || id > 0))
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    for (let move = 0; move < (practice ? 200000 : 20000) && !session.ended; move++) {
      // Real Redis delivers the publication asynchronously to this independent subscriber.
      if (!requests.size) {
        await new Promise((resolve) => {
          setTimeout(resolve, 1);
        });
        continue;
      }
      const [player, action] = requests.entries().next().value!;
      requests.delete(player);
      await match.receive({
        type: 'reaction',
        player,
        requestId: action.requestId,
        reaction: chooseReaction(player, players.get(player)!.view, action),
      });
    }
    if (!session.ended) throw new Error('Fixture session did not finish');
    // Observe the actual completion request. A manual flush or second record()
    // here could conceal a missed notification from the live owner.
    if (eventId && !recording) throw new Error('No Mimir request at match completion');
    const recorded = await recording;
    await replays.flush();
    if (eventId && (await new SpectatorReader(redis).join(match.gameId)).status !== 'waiting')
      throw new Error('Expected the live spectator feed to remain delayed');
    return {
      matchId: match.gameId,
      replayLink: replayLink(match.gameId),
      scores: match.engine.state.scores,
      sessionHash: recorded?.sessionHash,
      rounds: payload?.rounds.length ?? 0,
      recorded: !!recorded,
      ...(ratingChanges ? { ratingChanges } : {}),
    };
  } finally {
    await match.close();
    await stop();
  }
}
