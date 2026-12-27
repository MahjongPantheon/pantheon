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

import { IRedisClient } from '../../util/RedisClient';
import {
  matchmakingData,
  playerInLobby,
  lobbyMutedPlayers,
  lobbyEventsEgress,
  type LobbyEventsEgressType,
} from '../../util/redisSchema';
import { WorkerConnector } from '../WorkerConnector/WorkerConnector';
import { huginLog } from '../../util/huginLog';
import { Connection } from '../Connection/Connection';
import type { PantheonEvents } from '../../services/mimir/PantheonClient';
import { tournamentLobby } from '../../services/mimir/TournamentCoordinator';
import { isGuestId } from '../../../../Common/guests';
import type { IFreyClient } from '../../services/frey/IFreyClient';
import { isLobbyChatMuted } from '../../util/lobbyChat';
import { rulesets } from '../../rulesets/Rulesets';
import { sortLobbyPlayers } from '../../../../Common/lobbyModeration';
import { eventRuleset } from '../../services/mimir/eventRuleset';
import type { Ruleset } from '../../rulesets/Ruleset';
import { friendlyPlayer } from '../../friendly/FriendlyRooms';

import { playerGame } from '../../util/liveGames';

class ModerationForbidden extends Error {}

export class LobbyManager {
  protected _currentLobby: number | undefined;
  protected _personId: number | undefined;
  private canModerate = false;
  constructor(
    private readonly socket: Connection,
    private readonly connector: WorkerConnector,
    private readonly client: IRedisClient,
    private readonly events?: PantheonEvents,
    private readonly moderation?: IFreyClient
  ) {}

  protected _onMatchReady?: (gameId: string, withAi?: boolean) => void | Promise<void>;
  public onMatchReady(cb: (gameId: string, withAi?: boolean) => void | Promise<void>) {
    this._onMatchReady = cb;
  }

  public setPersonId(personId: number | undefined) {
    this._personId = personId;
  }

  public isPlayerInMatch(): PromiseLike<string | false> {
    if (!this._personId) {
      return Promise.resolve(false);
    }
    return playerGame(this.client, this._personId).then((id) => id ?? false);
  }

  protected async _updateCurrentLobby() {
    if (!this._personId) {
      return Promise.reject();
    }

    return await this.client
      .hGet<number>(playerInLobby(), this._personId.toString())
      .then((lobbyId) => {
        this._currentLobby = lobbyId;
      })
      .then(async () => {
        // TODO: maybe optimize to not fetch whole list one day
        const online = Object.values(
          await this.client.hGetAll<number>(playerInLobby()).catch(() => ({}))
        ).filter((v) => v === this._currentLobby).length;
        const waiting = (
          await this.client.get<number[]>(matchmakingData(this._currentLobby!)).catch(() => [])
        ).length;
        return {
          online,
          waiting,
        };
      });
  }

  public async handleLobbyEvents() {
    console.log('Handling lobby events');
    this.socket.on('enterLobby', async ({ lobby }) => {
      console.log(new Date(), 'Enter lobby received', lobby);
      if (!this._personId) {
        return;
      }
      try {
        await this.checkLobby(lobby);
      } catch {
        await this.socket.emit('enterLobbyFailed', undefined);
        return;
      }
      this.connector.pushLobbyAction(this._personId, lobby, { type: 'enter' }, 5, () => {
        this.socket.emit('enterLobbyFailed', undefined);
      });
    });

    this.socket.on('exitLobby', ({ lobby }) => {
      if (!this._personId) {
        return;
      }
      this.connector.pushLobbyAction(this._personId, lobby, { type: 'exit' }, 5, () => {
        this.socket.emit('exitLobbyFailed', undefined);
      });
    });

    this.socket.on('lobbyChatMessage', async (data) => {
      if (!this._personId) {
        return;
      }
      const { lobby, message } = data ?? {};
      try {
        if (typeof message !== 'string' || !message.trim()) throw new Error('Empty message');
        await this.checkLobby(lobby);
        if (await isLobbyChatMuted(this.client, lobby, this._personId)) {
          await this.socket.emit('chatLobbyFailed', { lobby, muted: true });
          return;
        }
      } catch {
        await this.socket.emit('chatLobbyFailed', undefined);
        return;
      }
      if (this._currentLobby !== lobby) {
        await this.socket.emit('chatLobbyFailed', undefined);
        return;
      }
      this.connector.pushLobbyAction(
        this._personId,
        lobby,
        { type: 'chat', message: message },
        5,
        () => {
          this.socket.emit('chatLobbyFailed', undefined);
        }
      );
    });

    this.socket.on('getLobbyOnlinePlayers', async (data) => {
      try {
        await this.requireModeration(data?.lobby);
        const ids = await this.socket.onlineLobbyPlayers(data.lobby);
        const [names, muted] = await Promise.all([
          this.moderation!.lobbyPlayerNames!(ids),
          this.client.hGetAll<boolean>(lobbyMutedPlayers(data.lobby)),
        ]);
        if (this._currentLobby !== data.lobby) return;
        await this.socket.emit('lobbyOnlinePlayers', {
          lobby: data.lobby,
          players: sortLobbyPlayers(
            names
              .filter((person) => ids.includes(person.id))
              .map((person) => ({ ...person, muted: Object.hasOwn(muted, String(person.id)) })),
            'en'
          ),
        });
      } catch (error) {
        await this.moderationFailed(data?.lobby, 'list', error);
      }
    });

    this.socket.on('setLobbyChatMute', async (data) => {
      try {
        await this.requireModeration(data?.lobby);
        if (
          !Number.isSafeInteger(data.personId) ||
          data.personId <= 0 ||
          data.personId > 2147483647 ||
          typeof data.muted !== 'boolean'
        )
          throw new Error('Invalid mute request');
        const ids = await this.socket.onlineLobbyPlayers(data.lobby);
        if (!ids.includes(data.personId) || this._currentLobby !== data.lobby)
          throw new Error('Player is no longer online in this lobby');
        if (data.muted)
          await this.client.hSet(lobbyMutedPlayers(data.lobby), String(data.personId), true);
        else await this.client.hDel(lobbyMutedPlayers(data.lobby), String(data.personId));
        await this.client.publish<LobbyEventsEgressType>(lobbyEventsEgress(), {
          type: 'egress_lobbyMuteChanged',
          lobbyId: data.lobby,
          playerId: data.personId,
        });
      } catch (error) {
        await this.moderationFailed(data?.lobby, 'mute', error);
      }
    });

    this.socket.on('requestMatchmaking', async ({ lobby, withAi, challengeId }) => {
      if (!this._personId) {
        return;
      }
      try {
        if (await this.client.get(friendlyPlayer(this._personId), null))
          throw new Error('Player is in a friendly room');
        if (
          challengeId !== undefined &&
          (lobby !== 0 ||
            !withAi ||
            this._personId <= 0 ||
            typeof challengeId !== 'string' ||
            !/^[a-f0-9-]{36}$/i.test(challengeId))
        )
          throw new Error('Invalid character challenge request');
        await this.checkLobby(lobby);
        if (
          lobby !== 0 &&
          (
            await this.events?.tournamentLobby?.({
              eventId: lobby,
              playerId: this._personId,
              seatingId: '',
            })
          )?.isTournament
        )
          throw new Error('Use the tournament Ready button');
        if (this.events && lobby !== 0 && withAi)
          throw new Error('Event games require four registered players');
      } catch {
        await this.socket.emit('matchmakingFailed', undefined);
        return;
      }
      this.connector.pushMatchmakingEvent(
        this._personId,
        lobby,
        withAi,
        5,
        (success) => {
          if (!success) {
            this.socket.emit('matchmakingFailed', undefined);
          } else {
            this.socket.emit('matchmakingRequested', undefined);
          }
        },
        challengeId
      );
    });

    this.socket.on('cancelMatchmaking', ({ lobby }) => {
      if (!this._personId) {
        return;
      }
      this.connector.pushCancelMatchmakingEvent(this._personId, lobby, 5, (success) => {
        if (!success) {
          this.socket.emit('matchmakingFailed', undefined);
        } else {
          this.socket.emit('matchmakingCancelled', undefined);
        }
      });
    });

    this.socket.on('tournamentReady', async ({ lobby, seatingId }) => {
      if (!this._personId || this._currentLobby !== lobby || !this.events?.tournamentReady) return;
      try {
        await this.checkLobby(lobby);
        const state = await this.events.tournamentReady({
          eventId: lobby,
          playerId: this._personId,
          seatingId,
        });
        await this.socket.emit('tournamentLobby', tournamentLobby(state, this._personId));
      } catch {
        await this.socket.emit('matchmakingFailed', undefined);
      }
    });

    this.socket.on('tournamentUnready', async ({ lobby, seatingId }) => {
      if (!this._personId || this._currentLobby !== lobby || !this.events?.tournamentUnready)
        return;
      try {
        await this.checkLobby(lobby);
        const state = await this.events.tournamentUnready({
          eventId: lobby,
          playerId: this._personId,
          seatingId,
        });
        await this.socket.emit('tournamentLobby', tournamentLobby(state, this._personId));
      } catch {
        await this.socket.emit('matchmakingFailed', undefined);
      }
    });

    return await this.connector.onLobbyEventReceived(async (event) => {
      if (!this._personId) {
        return;
      }
      switch (event.type) {
        case 'egress_lobbyMuteChanged':
          if (
            event.lobbyId === this._currentLobby &&
            (this.canModerate || event.playerId === this._personId)
          )
            try {
              await this.socket.emit('lobbyPlayerMuteChanged', {
                lobby: event.lobbyId,
                personId: event.playerId,
                muted: await isLobbyChatMuted(this.client, event.lobbyId, event.playerId),
              });
            } catch (error) {
              if (this.canModerate) await this.moderationFailed(event.lobbyId, 'mute', error);
            }
          break;
        case 'egress_lobbyChatRejected':
          if (event.playerId === this._personId && event.lobbyId === this._currentLobby)
            await this.socket.emit('chatLobbyFailed', { lobby: event.lobbyId, muted: true });
          break;
        case 'egress_tournamentLobby':
          if (event.playerId === this._personId && event.lobbyId === this._currentLobby)
            await this.socket.emit('tournamentLobby', event.state);
          break;
        case 'egress_matchmakingFailed':
          if (event.playerId === this._personId)
            await this.socket.emit('matchmakingFailed', undefined);
          break;
        case 'egress_lobbyEntered':
          console.log(new Date(), '[srv] Lobby enter event received', event.lobbyId);
          if (event.playerId === this._personId) {
            this._updateCurrentLobby()
              .then(async ({ online, waiting }) => {
                const lobby = this._currentLobby!;
                let rules: Ruleset | undefined;
                try {
                  rules =
                    lobby === 0
                      ? structuredClone(rulesets.get('Tenhou')!)
                      : this.events
                        ? eventRuleset(await this.events.config(lobby, [this._personId!], true))
                        : undefined;
                } catch (error) {
                  if (this._currentLobby === lobby)
                    await this.socket.emit('enterLobbyFailed', undefined);
                  throw error;
                }
                if (this._currentLobby !== lobby) return;
                await this.socket.setLobby(lobby, this._personId!);
                await this.socket
                  .emit('lobbyEntered', {
                    ...(rules ? { rules } : {}),
                    lobby,
                    usersOnline: online,
                    usersWaiting: waiting,
                  })
                  .catch(() => {
                    huginLog(
                      'server',
                      new Error('Failed to update current lobby.'),
                      'Lobby manager'
                    );
                  });
                if (this.moderation?.canModerateEvent) await this.sendModeration();
                if (event.lobbyId !== 0 && this.events?.tournamentLobby) {
                  const state = await this.events.tournamentLobby({
                    eventId: event.lobbyId,
                    playerId: this._personId!,
                    seatingId: '',
                  });
                  await this.socket.emit(
                    'tournamentLobby',
                    tournamentLobby(state, this._personId!)
                  );
                }
              })
              .catch(console.error);
          }
          break;
        case 'egress_lobbyExited':
          if (event.playerId === this._personId) {
            await this.socket.setLobby(undefined, this._personId);
            this.canModerate = false;
            this.socket.emit('lobbyExited', { lobby: this._currentLobby! }).then(() => {
              this._currentLobby = undefined;
            });
          }
          break;
        case 'egress_lobbyChat':
          if (event.lobbyId === this._currentLobby) {
            this.socket.emit('lobbyChatMessage', {
              lobby: this._currentLobby,
              from: event.from,
              message: event.message,
              ...(event.title ? { title: event.title } : {}),
            });
          }
          break;
        case 'egress_lobbyMatchReady':
          if (
            !event.friendly &&
            event.lobbyId === this._currentLobby &&
            event.players.includes(this._personId) &&
            !event.botPlayers?.includes(this._personId)
          ) {
            await this._onMatchReady?.(event.gameId, event.withAi);
            await this.socket.emit('matchReady', {
              matchId: event.gameId,
              players: event.players,
              ...(event.poolBots ? { poolBots: event.poolBots } : {}),
              ...(event.botPlayers
                ? { botPlayers: event.botPlayers, tournament: event.tournament }
                : {}),
              ...(event.withAi ? { withAi: true } : {}),
              ...(event.characterChallenge ? { characterChallenge: event.characterChallenge } : {}),
            });
          }
          break;
        default:
      }
    });
  }

  private async checkLobby(lobby: number) {
    if (!Number.isSafeInteger(lobby) || lobby < 0) throw new Error('Invalid lobby');
    if (isGuestId(this._personId!) && lobby !== 0) throw new Error('Guests use the common lobby');
    if (lobby !== 0 && this.events) await this.events.config(lobby, [this._personId!], true);
  }

  private async sendModeration() {
    const lobby = this._currentLobby!;
    this.canModerate =
      lobby > 0 &&
      (await this.moderation!.canModerateEvent!(this._personId!, lobby).catch(() => false));
    await this.socket.emit('lobbyChatModeration', {
      lobby,
      canModerate: this.canModerate,
      muted: await isLobbyChatMuted(this.client, lobby, this._personId!),
    });
  }

  private async requireModeration(lobby: number) {
    if (
      !this._personId ||
      this._personId <= 0 ||
      !Number.isSafeInteger(lobby) ||
      lobby <= 0 ||
      lobby > 2147483647 ||
      this._currentLobby !== lobby ||
      !this.moderation?.canModerateEvent ||
      !this.moderation.lobbyPlayerNames
    )
      throw new ModerationForbidden();
    const allowed = await this.moderation.canModerateEvent(this._personId, lobby);
    if (!allowed || this._currentLobby !== lobby) throw new ModerationForbidden();
    await this.checkLobby(lobby);
    this.canModerate = true;
  }

  private async moderationFailed(lobby: number, action: 'list' | 'mute', error: unknown) {
    const forbidden = error instanceof ModerationForbidden;
    if (forbidden && this._currentLobby === lobby) this.canModerate = false;
    await this.socket.emit('lobbyModerationFailed', {
      lobby,
      action,
      reason: forbidden ? 'forbidden' : 'unavailable',
    });
  }
}
