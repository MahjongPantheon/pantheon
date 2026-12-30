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

import type { IRedisClient } from '../../util/RedisClient';
import type { PlayerSticker } from '../../../../Common/stickers';
import {
  applySpectatorEntry,
  defaultSpectatorDelaySeconds,
  spectatorMatchPattern,
  type SpectatorEntry,
  type SpectatorGame,
  type SpectatorPatch,
  type SpectatorPlayer,
  type SpectatorStatus,
  type SpectatorTable,
} from '../../../../Common/spectator';

export const spectatorGames = 'njord:spectator:games';
const eventsKey = (id: string) => `njord:spectator:events:${id}`;
const snapshotsKey = (id: string) => `njord:spectator:snapshots:${id}`;
type StoredGame = SpectatorGame & { endedAt?: number; updatedAt: number };
const encode = (entry: SpectatorEntry) =>
  String(entry.sequence).padStart(16, '0') + ':' + JSON.stringify(entry);
const decode = (value: string): SpectatorEntry => JSON.parse(value.slice(value.indexOf(':') + 1));
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function changes(before: object, after: object): Record<string, unknown> {
  const a = before as Record<string, unknown>;
  const b = after as Record<string, unknown>;
  return Object.fromEntries(
    [...new Set([...Object.keys(a), ...Object.keys(b)])]
      .filter((key) => !equal(a[key], b[key]))
      .map((key) => [key, b[key] ?? null])
  );
}

/** Written once by the live owner. Socket workers can read only the released prefix. */
export class SpectatorFeed {
  private sequence = 0;
  private checkpointAt = -Infinity;
  private previous?: SpectatorTable;
  private readonly game: StoredGame;
  constructor(
    private readonly redis: IRedisClient,
    matchId: string,
    lobbyId: number,
    players: SpectatorPlayer[],
    delaySeconds = defaultSpectatorDelaySeconds,
    private readonly loadDelay?: () => Promise<number>,
    friendly = false
  ) {
    if (!Number.isInteger(delaySeconds) || delaySeconds < 0 || delaySeconds > 900)
      throw new Error('Invalid spectator delay');
    this.game = {
      matchId,
      lobbyId,
      players,
      delaySeconds,
      updatedAt: Date.now(),
      ...(friendly ? { friendly: true } : {}),
    };
  }
  async open() {
    await this.saveMetadata();
  }
  get delaySeconds() {
    return this.game.delaySeconds;
  }
  private async saveMetadata() {
    this.game.updatedAt = Date.now();
    await this.redis.hSet(
      spectatorGames,
      this.game.matchId,
      this.game,
      this.game.delaySeconds + 3600
    );
  }
  /** Preserve the last published table, including an in-flight declaration cue. */
  async sticker(sticker: PlayerSticker) {
    if (this.previous && this.game.endedAt === undefined)
      await this.append({ ...this.previous, sticker });
  }
  async append(state: SpectatorTable) {
    const first = !this.previous;
    if (first && this.loadDelay) {
      const delay = await this.loadDelay();
      if (!Number.isInteger(delay) || delay < 0 || delay > 900)
        throw new Error('Invalid spectator delay');
      this.game.delaySeconds = delay;
    }
    const now = Date.now();
    // Settled engine counters already point at the next deal. Results and the
    // delayed broadcast tail still describe the hand that was actually played.
    const progress = state.ended ? (this.previous ?? state) : state;
    const round = progress.roundResult?.status.roundIndex ?? progress.round;
    const honba = progress.roundResult?.status.honbaCount ?? progress.honba;
    const progressChanged = this.game.round !== round || this.game.honba !== honba;
    this.game.round = round;
    this.game.honba = honba;
    if (first) this.game.readyAt = now + this.game.delaySeconds * 1000;
    if (state.ended) this.game.endedAt = now;
    const checkpoint = first || state.ended === true || now - this.checkpointAt >= 15_000;
    const patch: SpectatorPatch = this.previous
      ? {
          ...changes(this.previous, state),
          frame: changes(this.previous.frame, state.frame),
        }
      : {};
    // The full frame is handled separately; keep each delta compact.
    if (!checkpoint && !Object.keys(patch.frame ?? {}).length) delete patch.frame;
    if (!checkpoint && !Object.keys(patch).length) return;
    const entry: SpectatorEntry = {
      sequence: ++this.sequence,
      at: now,
      ...(checkpoint ? { state } : { patch }),
    };
    const encoded = encode(entry);
    await this.redis.timelineAdd(eventsKey(this.game.matchId), now, encoded);
    if (checkpoint) {
      await this.redis.timelineAdd(snapshotsKey(this.game.matchId), now, encoded);
      this.checkpointAt = now;
      const before = now - this.game.delaySeconds * 1000 - 30_000;
      await Promise.all([
        this.redis.timelineTrim(eventsKey(this.game.matchId), before),
        this.redis.timelineTrim(snapshotsKey(this.game.matchId), before),
      ]);
    }
    if (checkpoint || progressChanged) await this.saveMetadata();
    const ttl = this.game.delaySeconds + 3600;
    await Promise.all([
      this.redis.expire(eventsKey(this.game.matchId), ttl),
      this.redis.expire(snapshotsKey(this.game.matchId), ttl),
    ]);
    this.previous = structuredClone(state);
  }
  async cancel() {
    if (this.previous) await this.append({ ...this.previous, ended: true });
    else {
      this.game.endedAt = Date.now();
      await this.saveMetadata();
    }
  }
}

/** No caller-supplied timestamp: the server controls both cutoff and reconnect snapshots. */
export class SpectatorReader {
  constructor(private readonly redis: IRedisClient) {}
  private publicGame(game: StoredGame): SpectatorGame {
    return {
      matchId: game.matchId,
      lobbyId: game.lobbyId,
      players: game.players,
      delaySeconds: game.delaySeconds,
      ...(game.friendly === true ? { friendly: true } : {}),
      ...(game.readyAt === undefined ? {} : { readyAt: game.readyAt }),
      ...(Number.isSafeInteger(game.round) && game.round! >= 0
        ? { round: game.round, honba: game.honba }
        : {}),
    };
  }
  private isEnded(game: StoredGame, now = Date.now()) {
    return (
      (game.endedAt !== undefined && now >= game.endedAt + game.delaySeconds * 1000) ||
      now > game.updatedAt + game.delaySeconds * 1000 + 120_000
    );
  }
  async list(lobbyId: number) {
    return (await this.lobby(lobbyId)).games;
  }
  async lobby(lobbyId: number) {
    if (!Number.isSafeInteger(lobbyId) || lobbyId < 0) throw new Error('Invalid lobby');
    const stored = await this.redis.hGetAll<StoredGame>(spectatorGames);
    const active = Object.values(stored).filter(
      (game) => game.lobbyId === lobbyId && !this.isEnded(game)
    );
    return {
      games: active.map((game) => this.publicGame(game)),
      // A finished table can still have a delayed broadcast tail to watch.
      playingTables: active.filter((game) => game.endedAt === undefined).length,
    };
  }
  async join(matchId: string): Promise<SpectatorStatus> {
    if (!spectatorMatchPattern.test(matchId)) return { status: 'unavailable' };
    const game = (await this.redis.hGetAll<StoredGame>(spectatorGames))[matchId];
    if (!game) return { status: 'ended' };
    if (this.isEnded(game)) return { status: 'ended', lobbyId: game.lobbyId };
    const cutoff = Date.now() - game.delaySeconds * 1000;
    const [base] = await this.redis.timelineRead(snapshotsKey(matchId), -Infinity, cutoff, true);
    if (!base) return { status: 'waiting', game: this.publicGame(game), serverNow: Date.now() };
    let entry = decode(base);
    let state = applySpectatorEntry(undefined, entry);
    for (const next of await this.entries(matchId, entry.at, entry.sequence, game.delaySeconds)) {
      state = applySpectatorEntry(state, next);
      entry = next;
    }
    // Redis reads can straddle the final release boundary; a new join must still see an ended URL.
    if (state.ended) return { status: 'ended', lobbyId: game.lobbyId };
    return {
      status: 'watching',
      game: this.publicGame(game),
      entry: { sequence: entry.sequence, at: entry.at, state },
    };
  }
  async entries(matchId: string, after: number, sequence: number, delaySeconds: number) {
    const values = await this.redis.timelineRead(
      eventsKey(matchId),
      after,
      Date.now() - delaySeconds * 1000
    );
    return values.map(decode).filter((entry) => entry.sequence > sequence);
  }
}
