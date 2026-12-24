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
import type { PantheonTournamentState, PantheonTournamentTable } from 'tsclients/proto/mimir.pb';
import type { TournamentLobby } from '../../../../Common/pantheonTournament';
import type { IRedisClient } from '../../util/RedisClient';
import {
  lobbyEventsEgress,
  playerInLobby,
  playerInGame,
  gameData,
  tournamentChanges,
} from '../../util/redisSchema';
import { deserializeState } from '../../worker/CurrentState';
import type { PantheonEvents } from './PantheonClient';

export function tournamentLobby(state: PantheonTournamentState, player: number): TournamentLobby {
  const table = state.tables.find((t) => !t.finished && t.playerIds.includes(player));
  return {
    lobby: state.eventId,
    isTournament: state.isTournament,
    seatingId: state.seatingId,
    phase: (state.phase || 'none') as TournamentLobby['phase'],
    deadline: state.readyDeadline,
    tableIndex: table?.tableIndex ?? 0,
    ready: state.readyPlayerIds.includes(player),
    players:
      table?.playerIds.map((id) => ({
        id,
        name: state.players.find((p) => p.id === id)?.title ?? 'Player ' + id,
        ready: table.botPlayerIds.includes(id) || state.readyPlayerIds.includes(id),
        bot: table.botPlayerIds.includes(id),
      })) ?? [],
  };
}

/** Discover changes through Mimir notifications; keep timing updates for active sessions. */
export class TournamentCoordinator {
  private readonly owner = randomUUID();
  private running = false;
  private pending = false;
  private active = false;
  private tournaments: PantheonTournamentState[] = [];
  private readonly announced = new Set<string>();
  constructor(
    private readonly redis: IRedisClient,
    private readonly events: PantheonEvents,
    private readonly launch: (eventId: number, table: PantheonTournamentTable) => Promise<void>
  ) {}

  async tick(refresh = true) {
    if (!this.events.listTournaments || !this.events.advanceTournament) return;
    if (this.running) {
      this.pending = true;
      return;
    }
    this.running = true;
    try {
      if (refresh) this.tournaments = (await this.events.listTournaments()).tournaments;
      const lobbyPlayers = await this.redis.hGetAll<number>(playerInLobby());
      for (const initial of this.tournaments) {
        try {
          let state = initial;
          const present = Object.entries(lobbyPlayers)
            .filter(([, lobby]) => Number(lobby) === state.eventId)
            .map(([id]) => Number(id));
          const available = (
            await Promise.all(
              present.map(async (id) => ({
                id,
                game: await this.redis.get<string>(playerInGame(id), ''),
              }))
            )
          )
            .filter((p) => !p.game)
            .map((p) => p.id);
          if (
            state.phase === 'waiting' ||
            (state.phase === 'running' && state.tables.some((table) => !table.finished))
          ) {
            const progress = (
              await Promise.all(
                state.tables.map(async (table) => {
                  const stored = await this.redis.get<string | null>(gameData(table.matchId), null);
                  if (!stored) return [];
                  const live = deserializeState(stored);
                  return [
                    {
                      matchId: table.matchId,
                      roundIndex: live.currentRound + 1,
                      honbaCount: live.honbaCount,
                    },
                  ];
                })
              )
            ).flat();
            state = await this.events.advanceTournament({
              eventId: state.eventId,
              seatingId: state.seatingId,
              presentPlayerIds: available,
              ownerId: this.owner,
              progress,
            });
            this.tournaments = this.tournaments.map((known) =>
              known.eventId === state.eventId ? state : known
            );
          }
          if (state.phase === 'seated')
            await this.notice(
              state,
              'seated',
              'The seating for the next session is ready. Check your table and press Ready.'
            );
          if (state.phase === 'waiting')
            await this.notice(
              state,
              'waiting',
              'The administrator has started the ready check. Please enter this lobby and press Ready within 3 minutes.'
            );
          for (const id of present) {
            await this.redis.publish(lobbyEventsEgress(), {
              type: 'egress_tournamentLobby',
              playerId: id,
              lobbyId: state.eventId,
              state: tournamentLobby(state, id),
            });
          }
          const unfinished = state.tables.filter((table) => !table.finished);
          if (
            state.phase === 'running' &&
            unfinished.length > 0 &&
            state.dispatchOwner === this.owner &&
            !this.announced.has(state.seatingId)
          ) {
            // Reserve every human before launching any table, preserving the session barrier.
            let reserved = true;
            for (const table of unfinished)
              for (const id of table.playerIds.filter(
                (player) => !table.botPlayerIds.includes(player)
              )) {
                const existing = await this.redis.get<string>(playerInGame(id), '');
                if (existing && existing !== table.matchId) {
                  reserved = false;
                  break;
                }
                if (!existing && !(await this.redis.setNX(playerInGame(id), table.matchId))) {
                  if ((await this.redis.get<string>(playerInGame(id), '')) !== table.matchId) {
                    reserved = false;
                    break;
                  }
                }
              }
            if (!reserved) continue;
            await Promise.all(unfinished.map((table) => this.launch(state.eventId, table)));
            this.announced.add(state.seatingId);
            await this.notice(state, 'running', 'The tournament session has started. Good luck!');
          }
        } catch (error) {
          console.error('Tournament dispatch will retry', initial.eventId, error);
        }
      }
      this.active = this.tournaments.some(
        (state) =>
          state.phase === 'waiting' ||
          (state.phase === 'running' && state.tables.some((table) => !table.finished))
      );
    } finally {
      this.running = false;
      if (this.pending) {
        this.pending = false;
        await this.tick();
      }
    }
  }

  private async notice(state: PantheonTournamentState, phase: string, message: string) {
    const key = 'njord:tournament_notice:' + state.seatingId + ':' + phase;
    if (!(await this.redis.setNX(key, true))) return;
    try {
      await this.redis.publish(lobbyEventsEgress(), {
        type: 'egress_lobbyChat',
        from: 0,
        lobbyId: state.eventId,
        message,
      });
      await this.redis.expire(key, 7 * 24 * 3600);
    } catch (error) {
      await this.redis.remove(key);
      throw error;
    }
  }

  async start() {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const run = (refresh = true) => {
      if (stopped) return;
      clearTimeout(retry);
      void this.tick(refresh).catch((error) => {
        if (stopped) return;
        console.error('Tournament update will retry', error);
        retry = setTimeout(() => run(refresh), 2000);
        retry.unref?.();
      });
    };
    const unsubscribe = await this.redis.subscribe(tournamentChanges(), () => run());
    const stopReconnect = this.redis.onReconnect?.(run);
    run();
    const timer = setInterval(() => {
      if (this.active && !this.running) run(false);
    }, 2000);
    timer.unref?.();
    return async () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(timer);
      stopReconnect?.();
      await unsubscribe();
    };
  }
}
