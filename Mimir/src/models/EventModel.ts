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

import { normalizePantheonRules } from '../helpers/pantheonRules.js';
import { GHOST_PLAYER_ID } from '../../../Common/constants.js';
import moment from 'moment-timezone';
import { LockMode, TransactionPropagation } from '@mikro-orm/core';
import { EventEntity } from '../entities/Event.entity.js';
import { TournamentPrizeModel } from './TournamentPrizeModel.js';
import { Model } from './Model.js';
import { PantheonTournamentModel } from './PantheonTournamentModel.js';
import { BOT_REPLACEMENT_ID, isOnlineTournament } from '../../../Common/pantheonTournament.js';
import { IdempotencyModel } from './IdempotencyModel.js';
import {
  EventsGetAllRegisteredPlayersPayload,
  EventsGetAllRegisteredPlayersResponse,
  EventsGetEventForEditPayload,
  EventsGetEventForEditResponse,
  EventsGetEventsByIdPayload,
  EventsGetEventsByIdResponse,
  EventsGetEventStatesPayload,
  EventsGetEventStatesResponse,
  EventsGetEventsPayload,
  EventsGetEventsResponse,
  EventsGetLastGamesPayload,
  EventsGetLastGamesResponse,
  EventsGetRecentPublicGamesResponse,
  EventsGetPrescriptedEventConfigResponse,
  EventsGetRatingTableResponse,
  EventsGetTablesStatePayload,
  EventsGetTablesStateResponse,
  EventsGetTimerStateResponse,
  EventsUpdateEventPayload,
  EventsUpdatePrescriptedEventConfigPayload,
  PlayersGetCurrentSessionsPayload,
  PlayersGetCurrentSessionsResponse,
  PlayersGetMyEventsResponse,
} from 'tsclients/proto/mimir.pb.js';
import {
  EventType,
  Event,
  PlatformType,
  GenericEventPayload,
  GameConfig,
  TournamentGamesStatus,
  SessionStatus,
  RegisteredPlayer,
  EventData,
  GenericSuccessResponse,
  PersonEx,
  WindShuffleMode,
} from 'tsclients/proto/atoms.pb.js';
import { EventRegisteredPlayersEntity } from '../entities/EventRegisteredPlayers.entity.js';
import { PlayerHistoryEntity } from '../entities/PlayerHistory.entity.js';
import { SessionModel } from './SessionModel.js';
import { PlayerHistoryModel } from './PlayerHistoryModel.js';
import { PenaltyEntity } from '../entities/Penalty.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { formatGameResult } from '../helpers/formatters.js';
import { SessionResultsModel } from './SessionResultsModel.js';
import { RoundModel } from './RoundModel.js';
import { PlayerModel } from './PlayerModel.js';
import { EventRegistrationModel } from './EventRegistrationModel.js';
import { RulesetEntity } from '../entities/Ruleset.entity.js';
import { SessionResultsEntity } from '../entities/SessionResults.entity.js';
import { SessionState } from '../helpers/SessionState.js';
import { RoundEntity } from '../entities/Round.entity.js';
import { EventPrescriptEntity } from '../entities/EventPrescript.entity.js';
import { checkForErrors, unpackScript } from '../helpers/eventPrescript.js';
import { AchievementsModel } from './AchievementsModel.js';
import { PlayerStatsModel } from './PlayerStatsModel.js';
import { filterPersonalDataSingle } from '../helpers/filterPersonalData.js';

const ID_PLACEHOLDER = '##ID##';

export class EventModel extends Model {
  private validateSanmaSettings(rules: RulesetEntity['rules'], type?: EventType | null): void {
    if (!rules.withSanma) return;
    if (type === EventType.EVENT_TYPE_ONLINE) {
      throw new Error('Sanma online replay imports are not supported');
    }
    if ((rules.oka ?? 0) % 3 !== 0) {
      throw new Error('Sanma oka must be divisible by 3');
    }
    if ((rules.sanmaDrawPayments ?? 0) < 0 || (rules.sanmaDrawPayments ?? 0) % 200 !== 0) {
      throw new Error('Sanma draw payments must be a nonnegative multiple of 200');
    }
    if ((rules.sanmaChomboPayments ?? 0) < 0 || (rules.sanmaChomboPayments ?? 0) % 100 !== 0) {
      throw new Error('Sanma chombo payment must be a nonnegative multiple of 100');
    }
  }

  async findById(id: number[]) {
    return this.repo.em.transactional(
      async () => {
        return await this.repo.em.findAll(EventEntity, {
          where: {
            id,
          },
          populate: ['onlinePlatform', 'ruleset'],
        });
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  protected _formatEventList(
    events: EventEntity[],
    sessionCounts: Record<number, number>
  ): Event[] {
    return events.map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      isRatingShown: !e.hideResults,
      tournamentStarted: !!e.syncStart && sessionCounts[e.id] > 0,
      type:
        e.isOnline && e.syncStart
          ? EventType.EVENT_TYPE_ONLINE_TOURNAMENT
          : e.isOnline
            ? e.onlinePlatform === PlatformType.PLATFORM_TYPE_PANTHEON
              ? EventType.EVENT_TYPE_PANTHEON
              : EventType.EVENT_TYPE_ONLINE
            : e.syncStart
              ? EventType.EVENT_TYPE_TOURNAMENT
              : EventType.EVENT_TYPE_LOCAL,
      hasSeries: e.seriesLength > 0,
      achievementsShown: !e.hideAchievements,
      platformId: e.onlinePlatform ?? PlatformType.PLATFORM_TYPE_UNSPECIFIED,
      finished: !!e.finished,
      isPrescripted: !!e.isPrescripted,
      isTeam: !!e.isTeam,
      isListed: !!e.isListed,
      minGamesCount: e.minGamesCount,
      withYakitori: e.ruleset.rules.withYakitori,
      withChips: e.ruleset.rules.chipsValue > 0,
      allowManualAddReplay: !!e.allowManualAddReplay,
    }));
  }

  protected async _getSessionCounts(eventIds: number[]): Promise<Record<number, number>> {
    if (eventIds.length === 0) {
      return {};
    }
    const sessions = await this.repo.em
      .getKysely<any>()
      .selectFrom('session')
      .select(['event_id', (eb) => eb.fn.count('id').as('session_count')])
      .where('event_id', 'in', eventIds)
      .groupBy('event_id')
      .execute();

    return sessions.reduce<Record<number, number>>((acc, session) => {
      acc[session.event_id] = Number(session.session_count);
      return acc;
    }, {});
  }

  async getEvents(
    eventsGetEventsPayload: EventsGetEventsPayload
  ): Promise<EventsGetEventsResponse> {
    return this.repo.em.transactional(
      async () => {
        const [data, total] = await this.repo.em.findAndCount(
          EventEntity,
          {
            ...(eventsGetEventsPayload.filter
              ? {
                  title: {
                    $ilike: `%${decodeURIComponent(eventsGetEventsPayload.filter)}%`,
                  },
                }
              : {}),
            ...(eventsGetEventsPayload.onlyOngoing ? { finished: 0 } : {}),
            ...(eventsGetEventsPayload.filterUnlisted
              ? {
                  isListed: 1,
                }
              : {}),
          },
          {
            populate: ['ruleset'],
            limit: Math.min(eventsGetEventsPayload.limit, 100),
            offset: eventsGetEventsPayload.offset,
            orderBy: { id: -1 },
          }
        );

        const sessionCounts = await this._getSessionCounts(data.map((e) => e.id));

        return {
          events: this._formatEventList(data, sessionCounts),
          total,
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getEventsById(
    eventsGetEventsByIdPayload: EventsGetEventsByIdPayload
  ): Promise<EventsGetEventsByIdResponse> {
    return this.repo.em.transactional(
      async () => {
        const data = await this.repo.em.findAll(EventEntity, {
          where: {
            id: eventsGetEventsByIdPayload.ids,
          },
          orderBy: { id: -1 },
        });

        const sessionCounts = await this._getSessionCounts(data.map((e) => e.id));

        return {
          events: this._formatEventList(data, sessionCounts),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getEventStates(
    payload: EventsGetEventStatesPayload
  ): Promise<EventsGetEventStatesResponse> {
    const events = await this.repo.em.findAll(EventEntity, {
      where: { id: payload.ids },
      fields: ['id', 'finished'],
      orderBy: { id: -1 },
    });
    return { events: events.map((event) => ({ id: event.id, finished: !!event.finished })) };
  }

  async getMyEvents(personId: number): Promise<PlayersGetMyEventsResponse> {
    return this.repo.em.transactional(
      async () => {
        if (!Number.isSafeInteger(personId) || personId <= 0) return { events: [] };
        const regs = await this.repo.em.findAll(EventRegisteredPlayersEntity, {
          where: {
            playerId: personId,
          },
          fields: ['event'],
        });

        const events = await this.repo.em.findAll(EventEntity, {
          where: {
            $or: [
              { id: { $in: regs.map((r) => r.event.id) } },
              {
                freeParticipation: true,
                isOnline: 1,
                syncStart: 1,
                onlinePlatform: PlatformType.PLATFORM_TYPE_PANTHEON,
              },
            ],
            finished: 0,
          },
          fields: ['id', 'title', 'isOnline', 'description', 'onlinePlatform'],
          orderBy: {
            id: -1,
          },
        });
        return {
          events: events.map((e) => ({
            id: e.id,
            title: e.title,
            description: e.description,
            isOnline: !!e.isOnline,
            platformId: e.onlinePlatform ?? PlatformType.PLATFORM_TYPE_UNSPECIFIED,
          })),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getGameConfig(genericEventPayload: GenericEventPayload): Promise<GameConfig> {
    return this.repo.em.transactional(
      async () => {
        const data = await this.repo.em.findOne(
          EventEntity,
          {
            id: genericEventPayload.eventId,
          },
          {
            orderBy: {
              id: -1,
            },
          }
        );

        if (!data) {
          throw new Error('Event not found');
        }

        return {
          allowPlayerAppend: !!data.allowPlayerAppend,
          allowViewOtherTables: !!data.allowViewOtherTables,
          autoSeating: !!data.autoSeating,
          eventDescription: data.description,
          eventStatHost: data.statHost.replace(ID_PLACEHOLDER, data.id.toString()),
          eventTitle: data.title,
          gameDuration: data.gameDuration ?? 0,
          gamesStatus:
            data.gamesStatus ?? TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_UNSPECIFIED,
          hideAddReplayButton: !data.isOnline,
          hideResults: !!data.hideResults,
          isFinished: !!data.finished,
          isOnline: !!data.isOnline,
          freeParticipation: data.freeParticipation,
          isPrescripted: !!data.isPrescripted,
          isTeam: !!data.isTeam,
          lobbyId: data.lobbyId ?? 0,
          minGamesCount: data.minGamesCount,
          rulesetConfig: data.ruleset.rules,
          rulesetTitle: data.ruleset.title,
          seriesLength: data.seriesLength,
          syncEnd: !!data.syncEnd,
          syncStart: !!data.syncStart,
          timezone: data.timezone,
          usePenalty: !!data.usePenalty,
          useTimer: !!data.useTimer,
          windShuffleMode: data.windShuffleMode,
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getRatingTable(
    eventIdList: number[],
    orderBy: string,
    order: 'asc' | 'desc',
    isAdmin: boolean,
    onlyMinGames: boolean,
    dateFrom: string | null,
    dateTo: string | null
  ): Promise<EventsGetRatingTableResponse> {
    return this.repo.em.transactional(
      async () => {
        const events = await this.repo.em.findAll(EventEntity, {
          where: {
            id: { $in: eventIdList },
          },
          populate: ['ruleset'],
        });
        const mainEvent = events.find((e) => e.id === eventIdList[0]);
        if (!mainEvent) {
          throw new Error('Main event not found');
        }

        const sessionModel = this.getModel(SessionModel);
        const playerHistoryModel = this.getModel(PlayerHistoryModel);

        const dataItems: PlayerHistoryEntity[] = isAdmin
          ? await sessionModel.getPrefinishedItems(mainEvent.ruleset, eventIdList)
          : await playerHistoryModel.getHistoryItems(
              mainEvent.ruleset,
              eventIdList,
              mainEvent.timezone,
              dateFrom,
              dateTo
            );

        const [{ people: playerItems }, regData, penalties] = await Promise.all([
          dataItems.length
            ? this.repo.frey.GetPersonalInfo({
                ids: dataItems.map((item) => item.playerId),
              })
            : Promise.resolve({ people: [] }),
          this.repo.em.findAll(EventRegisteredPlayersEntity, {
            where: { event: mainEvent },
          }),
          this.repo.em.findAll(PenaltyEntity, {
            where: {
              event: {
                id: { $in: eventIdList },
              },
            },
          }),
        ]);

        const historyItems = playerHistoryModel.mergeData(
          playerHistoryModel.mergeSeveralEvents(dataItems, mainEvent.ruleset),
          playerItems,
          regData,
          penalties
        );
        const data = playerHistoryModel.sortItems(
          orderBy,
          playerItems.reduce(
            (acc, p) => {
              acc[p.id] = p;
              return acc;
            },
            {} as Record<number, PersonEx>
          ),
          historyItems
        );

        if (order === 'desc') {
          data.reverse();
        }

        return {
          list: (onlyMinGames
            ? data.filter((r) => r.gamesPlayed >= mainEvent.minGamesCount)
            : data
          ).map((item) => ({
            id: item.playerId,
            title: item.playerTitle!,
            tenhouId: item.playerTenhouId ?? '',
            roninId: item.playerRoninId ?? '',
            rating: item.rating,
            chips: item.chips ?? 0,
            winnerZone: item.rating >= (mainEvent.ruleset.rules.startRating ?? 0),
            avgPlace: item.avgPlace ?? 0,
            avgScore: item.avgScore ?? 0,
            gamesPlayed: item.gamesPlayed ?? 0,
            teamName: item.playerTeamName ?? '',
            hasAvatar: item.playerHasAvatar ?? false,
            lastUpdate: item.playerLastUpdate ?? '',
            penaltiesAmount: item.penaltiesAmount ?? 0,
            penaltiesCount: item.penaltiesCount ?? 0,
          })),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getRecentPublicGames(): Promise<EventsGetRecentPublicGamesResponse> {
    return this.repo.em.transactional(
      async () => {
        const db = this.repo.em.getKysely<any>();
        const rankedGames = db
          .selectFrom('session as s')
          .innerJoin('event as e', 'e.id', 's.event_id')
          .where('s.status', '=', SessionStatus.SESSION_STATUS_FINISHED)
          .where('e.is_listed', '=', 1)
          .where('e.hide_results', '=', 0)
          .where('s.end_date', 'is not', null)
          .select([
            's.id',
            's.end_date',
            (eb) =>
              eb.fn
                .agg<number>('row_number', [])
                .over((ob) =>
                  ob.partitionBy('s.event_id').orderBy('s.end_date', 'desc').orderBy('s.id', 'desc')
                )
                .as('event_rank'),
          ]);
        const latestGames = await db
          .selectFrom(rankedGames.as('ranked_games'))
          .select('id')
          .where('event_rank', '=', 1)
          .orderBy('end_date', 'desc')
          .orderBy('id', 'desc')
          .limit(5)
          .execute();
        if (latestGames.length === 0) {
          return { games: [] };
        }

        const games = await this.repo.em.findAll(SessionEntity, {
          where: {
            id: { $in: latestGames.map((game) => game.id) },
            status: SessionStatus.SESSION_STATUS_FINISHED,
            endDate: { $ne: null },
            event: { isListed: 1, hideResults: 0 },
          },
          orderBy: { endDate: -1, id: -1 },
          limit: 5,
          populate: ['event.ruleset'],
          fields: [
            'representationalHash',
            'endDate',
            'event.id',
            'event.title',
            'event.timezone',
            'event.ruleset.rules',
          ],
        });
        if (games.length === 0) {
          return { games: [] };
        }

        const [results, players] = await Promise.all([
          this.repo.em.find(
            SessionResultsEntity,
            { session: { id: { $in: games.map((game) => game.id) } } },
            { fields: ['session', 'playerId', 'score'] }
          ),
          this.getModel(SessionModel).getPlayersOfGames(games),
        ]);
        return {
          games: games.map((game) => {
            const names = new Map(
              (players.players.get(game.id) ?? []).map((player) => [player.id, player.title])
            );
            return {
              sessionHash: game.representationalHash!,
              eventId: game.event.id,
              eventTitle: game.event.title,
              startPoints: game.event.ruleset.rules.startPoints,
              date: moment.utc(game.endDate).tz(game.event.timezone).format('YYYY-MM-DD HH:mm:ss'),
              players: results
                .filter((result) => result.session.id === game.id)
                .map((result) => ({
                  playerId: result.playerId,
                  title: names.get(result.playerId) ?? '',
                  score: result.score,
                })),
            };
          }),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getLastFinishedGames(
    eventList: EventEntity[],
    limit: number,
    offset: number,
    orderBy: keyof SessionEntity,
    order: 'asc' | 'desc'
  ): Promise<EventsGetLastGamesResponse> {
    const sessionModel = this.getModel(SessionModel);
    const roundModel = this.getModel(RoundModel);
    const sessionResultsModel = this.getModel(SessionResultsModel);

    const games = await sessionModel.findByEventAndStatus(
      eventList.map((event) => event.id),
      [SessionStatus.SESSION_STATUS_FINISHED],
      offset,
      limit,
      orderBy,
      order
    );

    const [gamesCount, sessionResults, rounds, players] = await Promise.all([
      sessionModel.getGamesCount(
        eventList.map((event) => event.id),
        SessionStatus.SESSION_STATUS_FINISHED
      ),
      sessionResultsModel.findBySession(games.map((game) => game.id)),
      roundModel.findBySessionIds(games.map((game) => game.id)),
      sessionModel.getPlayersOfGames(games),
    ]);

    return {
      games: games.map((g) =>
        formatGameResult(
          g,
          eventList[0].onlinePlatform ?? PlatformType.PLATFORM_TYPE_UNSPECIFIED,
          players.players.get(g.id) ?? [],
          sessionResults.filter((r) => r.session.id === g.id),
          rounds.filter((r) => r.session.id === g.id),
          g.event
        )
      ),
      totalGames: gamesCount,
    };
  }

  async getTimerState(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        const event = await this.findById([eventId]);
        if (event.length === 0) {
          throw new Error('Event not found');
        }

        if (!event[0].useTimer) {
          return {
            started: false,
            finished: false,
            timeRemaining: 0,
            waitingForTimer: false,
            hideSeatingAfter: 0,
          };
        }

        const timerState: EventsGetTimerStateResponse = {
          started: false,
          finished: false,
          timeRemaining: 0,
          waitingForTimer:
            event[0].gamesStatus === TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_SEATING_READY,
          // show seating for 10 mins after start
          hideSeatingAfter: (event[0].gameDuration! - 10) * 60,
        };
        if (!event[0].lastTimer) {
          timerState.started = false;
          timerState.finished = false;
          timerState.timeRemaining = 0;
        } else if (
          event[0].lastTimer + (event[0].gameDuration ?? 0) * 60 >
          Math.floor(Date.now() / 1000)
        ) {
          // game in progress
          timerState.started = true;
          timerState.finished = false;
          timerState.timeRemaining =
            event[0].lastTimer + (event[0].gameDuration ?? 0) * 60 - Math.floor(Date.now() / 1000);
        }
        return timerState;
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getTimerStateForSessions(
    eventId: number,
    sessions: SessionEntity[]
  ): Promise<Record<string, EventsGetTimerStateResponse>> {
    const event = await this.findById([eventId]);
    if (event.length === 0) {
      throw new Error('Event not found');
    }

    if (!event[0].useTimer) {
      return {};
    }

    const timerState: Record<string, EventsGetTimerStateResponse> = {};
    for (const session of sessions) {
      if (event[0].finished) {
        timerState[session.representationalHash!] = {
          started: false,
          finished: true,
          timeRemaining: 0,
          waitingForTimer: false,
          hideSeatingAfter: 0,
        };
      } else {
        timerState[session.representationalHash!] = {
          started: false,
          finished: false,
          timeRemaining: 0,
          waitingForTimer:
            event[0].gamesStatus === TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_SEATING_READY,
          // show seating for 10 mins after start
          hideSeatingAfter: (event[0].gameDuration! - 10) * 60,
        };
        if (!event[0].lastTimer) {
          timerState[session.representationalHash!].started = false;
          timerState[session.representationalHash!].finished = false;
          timerState[session.representationalHash!].timeRemaining = 0;
        } else if (
          event[0].lastTimer + (event[0].gameDuration ?? 0) * 60 + session.extraTime >
          Math.floor(Date.now() / 1000)
        ) {
          // game in progress
          timerState[session.representationalHash!].started = true;
          timerState[session.representationalHash!].finished = false;
          timerState[session.representationalHash!].timeRemaining =
            event[0].lastTimer +
            (event[0].gameDuration ?? 0) * 60 +
            session.extraTime -
            Math.floor(Date.now() / 1000);
        }
      }
    }
    return timerState;
  }

  async getLastGames(eventsGetLastGamesPayload: EventsGetLastGamesPayload) {
    return this.repo.em.transactional(
      async () => {
        if (eventsGetLastGamesPayload.eventIdList.length === 0) {
          throw new Error('Event id list is empty');
        }

        const events = await this.findById(eventsGetLastGamesPayload.eventIdList);

        if (events.length !== eventsGetLastGamesPayload.eventIdList.length) {
          throw new Error('Some of events were not found in database');
        }

        if (
          eventsGetLastGamesPayload.orderBy &&
          !['id', 'endDate'].includes(eventsGetLastGamesPayload.orderBy)
        ) {
          throw new Error('Invalid orderBy parameter; Valid options: id, endDate');
        }

        if (
          eventsGetLastGamesPayload.order &&
          !['asc', 'desc'].includes(eventsGetLastGamesPayload.order)
        ) {
          throw new Error('Invalid order parameter; Valid options: asc, desc');
        }

        return this.getLastFinishedGames(
          events,
          eventsGetLastGamesPayload.limit,
          eventsGetLastGamesPayload.offset,
          eventsGetLastGamesPayload.orderBy as 'id' | 'endDate',
          eventsGetLastGamesPayload.order as 'asc' | 'desc'
        );
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getCurrentGames(
    playersGetCurrentSessionsPayload: PlayersGetCurrentSessionsPayload
  ): Promise<PlayersGetCurrentSessionsResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.findById([playersGetCurrentSessionsPayload.eventId]);

        if (event.length === 0) {
          throw new Error('Event not found');
        }

        const sessionModel = this.getModel(SessionModel);
        const sessions = await sessionModel.findByPlayerAndEvent(
          playersGetCurrentSessionsPayload.playerId,
          playersGetCurrentSessionsPayload.eventId,
          SessionStatus.SESSION_STATUS_INPROGRESS
        );
        const sessionMap = new Map(sessions.map((s) => [s.id, s]));

        const [timerState, { players, replaceMap }] = await Promise.all([
          this.getTimerStateForSessions(playersGetCurrentSessionsPayload.eventId, sessions),
          sessionModel.getPlayersOfGames(sessions, true),
        ]);

        return {
          sessions: sessions.map((s) => ({
            ...s,
            status: s.status!,
            sessionHash: s.representationalHash!,
            timerState: timerState[s.representationalHash!],
            players: players.get(s.id)!.map((p) => ({
              id: p.id,
              title: p.title,
              score: sessionMap.get(s.id)!.intermediateResults?.scores[p.id] ?? 0,
              replacedBy: replaceMap.has(p.id)
                ? {
                    id: replaceMap.get(p.id)!.id,
                    title: replaceMap.get(p.id)!.title,
                    hasAvatar: replaceMap.get(p.id)!.hasAvatar,
                    lastUpdate: replaceMap.get(p.id)!.lastUpdate,
                  }
                : undefined,
              ratingDelta: 0, // unused, remove some day
              hasAvatar: p.hasAvatar,
              lastUpdate: p.lastUpdate,
              yakitori: sessionMap.get(s.id)!.intermediateResults?.yakitori?.[p.id] ?? false,
            })),
          })),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getAllRegisteredPlayers(
    eventsGetAllRegisteredPlayersPayload: EventsGetAllRegisteredPlayersPayload
  ): Promise<EventsGetAllRegisteredPlayersResponse> {
    return this.repo.em.transactional(
      async () => {
        if (eventsGetAllRegisteredPlayersPayload.eventIds.length === 0) {
          throw new Error('Event IDs parameter is required');
        }
        const events = await this.findById(eventsGetAllRegisteredPlayersPayload.eventIds);
        if (events.length !== eventsGetAllRegisteredPlayersPayload.eventIds.length) {
          throw new Error('One or more events not found');
        }
        const needLocalIds = events.length === 1 && events[0].isPrescripted;
        const botReplacements = new Set(
          (
            await this.getModel(EventRegistrationModel).findByEventId(
              eventsGetAllRegisteredPlayersPayload.eventIds
            )
          )
            .filter((r) => r.replacementId === BOT_REPLACEMENT_ID)
            .map((r) => r.playerId)
        );

        const playerModel = this.getModel(PlayerModel);
        const eventRegModel = this.getModel(EventRegistrationModel);

        const [{ players, replaceMap }, ignoredPlayers, localMap, teamNames] = await Promise.all([
          playerModel.findPlayersForEvents(eventsGetAllRegisteredPlayersPayload.eventIds),
          eventRegModel.findIgnoredPlayersIdsByEvent(eventsGetAllRegisteredPlayersPayload.eventIds),
          needLocalIds
            ? eventRegModel.findLocalIdsMapByEvent(events[0].id)
            : Promise.resolve(new Map<number, number>()),
          events[0].isTeam
            ? eventRegModel.findTeamNameMapByEvent(events[0].id)
            : Promise.resolve(new Map<number, string>()),
        ]);

        return {
          players: players.map((player) => {
            const localId = localMap.get(player.id);
            const teamName = teamNames.get(player.id);
            const data: RegisteredPlayer = {
              id: player.id,
              title: player.title,
              localId,
              teamName,
              tenhouId: player.tenhouId,
              roninId: player.roninId,
              majsoulId: player.msAccountId,
              majsoulNickname: player.msNickname,
              hasAvatar: player.hasAvatar,
              lastUpdate: player.lastUpdate,
              ignoreSeating: ignoredPlayers.includes(player.id),
              replacedBy: botReplacements.has(player.id)
                ? { id: BOT_REPLACEMENT_ID, title: 'Smart bot', hasAvatar: false, lastUpdate: '' }
                : replaceMap.has(player.id)
                  ? {
                      id: replaceMap.get(player.id)!.id,
                      title: replaceMap.get(player.id)!.title,
                      hasAvatar: replaceMap.get(player.id)!.hasAvatar,
                      lastUpdate: replaceMap.get(player.id)!.lastUpdate,
                    }
                  : null,
            };
            return data;
          }),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getEventForEdit(
    eventsGetEventForEditPayload: EventsGetEventForEditPayload
  ): Promise<EventsGetEventForEditResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(
          EventEntity,
          {
            id: eventsGetEventForEditPayload.id,
          },
          { populate: ['onlinePlatform', 'ruleset'] }
        );

        if (!event) {
          throw new Error(`Event ${eventsGetEventForEditPayload.id} not found`);
        }

        return {
          id: eventsGetEventForEditPayload.id,
          event: {
            type:
              event.isOnline && event.syncStart
                ? EventType.EVENT_TYPE_ONLINE_TOURNAMENT
                : event.isOnline
                  ? event.onlinePlatform === PlatformType.PLATFORM_TYPE_PANTHEON
                    ? EventType.EVENT_TYPE_PANTHEON
                    : EventType.EVENT_TYPE_ONLINE
                  : event.syncStart
                    ? EventType.EVENT_TYPE_TOURNAMENT
                    : EventType.EVENT_TYPE_LOCAL,
            title: event.title,
            description: event.description,
            duration: event.gameDuration ?? 0,
            timezone: event.timezone,
            lobbyId: event.lobbyId ?? 0,
            spectatorDelaySeconds: event.spectatorDelaySeconds,
            seriesLength: event.seriesLength,
            minGames: event.minGamesCount,
            isTeam: event.isTeam === 1,
            isPrescripted: event.isPrescripted === 1,
            rulesetConfig: event.ruleset.rules,
            isListed: event.isListed === 1,
            isRatingShown: event.hideResults === 0,
            achievementsShown: event.hideAchievements === 0,
            allowViewOtherTables: event.allowViewOtherTables === 1,
            freeParticipation: event.freeParticipation,
            allowPlayerAppend: event.allowPlayerAppend === 1,
            tournamentPrizes: { places: event.tournamentPrizes },
            platformId: event.onlinePlatform ?? PlatformType.PLATFORM_TYPE_UNSPECIFIED,
            allowManualAddReplay: !!event.allowManualAddReplay,
            windShuffleMode: event.windShuffleMode ?? WindShuffleMode.WIND_SHUFFLE_MODE_UNSPECIFIED,
          },
          finished: event.finished === 1,
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async createEvent(eventData: EventData): Promise<GenericEventPayload> {
    const create = async () => {
      const createdEvent = await this.repo.em.transactional(
        async () => {
          if (!eventData.rulesetConfig) {
            throw new Error('Ruleset configuration is required');
          }

          if (
            eventData.type === EventType.EVENT_TYPE_PANTHEON ||
            eventData.type === EventType.EVENT_TYPE_ONLINE_TOURNAMENT ||
            (eventData.type === EventType.EVENT_TYPE_ONLINE &&
              eventData.platformId === PlatformType.PLATFORM_TYPE_PANTHEON)
          ) {
            eventData.platformId = PlatformType.PLATFORM_TYPE_PANTHEON;
            eventData.allowManualAddReplay = false;
            eventData.lobbyId = 0;
            eventData.rulesetConfig = normalizePantheonRules(eventData.rulesetConfig);
          }

          // Check if we have rights to create new event
          if (!this.repo.meta.personId) {
            throw new Error("You don't have the necessary permissions to create a new event");
          }

          const statHost = this.repo.config.sigrunUrl + '/event/' + ID_PLACEHOLDER + '/info';
          const event = new EventEntity();
          event.title = eventData.title;
          event.description = eventData.description;
          event.gameDuration = eventData.duration;
          event.timezone = eventData.timezone;
          event.isListed = eventData.isListed ? 1 : 0;
          event.hideResults = eventData.isRatingShown ? 0 : 1;
          event.hideAchievements = eventData.achievementsShown ? 0 : 1;
          event.seriesLength = eventData.seriesLength;
          event.minGamesCount = eventData.minGames;
          this.validateSanmaSettings(eventData.rulesetConfig, eventData.type);
          event.ruleset = new RulesetEntity('custom', 'custom', eventData.rulesetConfig);
          event.allowViewOtherTables = eventData.allowViewOtherTables ? 1 : 0;
          event.allowManualAddReplay = eventData.allowManualAddReplay ? 1 : 0;
          event.onlinePlatform = eventData.platformId;
          event.statHost = statHost;
          event.windShuffleMode = eventData.windShuffleMode ?? undefined;
          if (
            eventData.spectatorDelaySeconds !== undefined &&
            eventData.spectatorDelaySeconds !== null
          ) {
            if (
              !Number.isInteger(eventData.spectatorDelaySeconds) ||
              eventData.spectatorDelaySeconds < 0 ||
              eventData.spectatorDelaySeconds > 900
            )
              throw new Error('Spectator delay must be between 0 and 900 seconds');
            event.spectatorDelaySeconds = eventData.spectatorDelaySeconds;
          }
          event.freeParticipation =
            eventData.type === EventType.EVENT_TYPE_ONLINE_TOURNAMENT &&
            !!eventData.freeParticipation;
          event.finished = 0;

          switch (eventData.type) {
            case EventType.EVENT_TYPE_ONLINE_TOURNAMENT:
              event.allowPlayerAppend = 0;
              event.autoSeating = 1;
              event.syncStart = 1;
              event.syncEnd = 1;
              event.isOnline = 1;
              event.useTimer = 0;
              event.usePenalty = 1;
              event.isTeam = eventData.isTeam ? 1 : 0;
              event.lobbyId = 0;
              event.isPrescripted = 0;
              break;
            case EventType.EVENT_TYPE_TOURNAMENT:
              event.allowPlayerAppend = 0;
              event.autoSeating = eventData.isPrescripted ? 0 : 1;
              event.syncStart = 1;
              event.syncEnd = 1;
              event.isOnline = 0;
              event.useTimer = 1;
              event.usePenalty = 1;
              event.isTeam = eventData.isTeam ? 1 : 0;
              event.isPrescripted = eventData.isPrescripted ? 1 : 0;
              break;
            case EventType.EVENT_TYPE_PANTHEON:
            case EventType.EVENT_TYPE_ONLINE:
              event.allowPlayerAppend =
                eventData.platformId !== PlatformType.PLATFORM_TYPE_PANTHEON &&
                eventData.allowPlayerAppend
                  ? 1
                  : 0;
              event.autoSeating = 0;
              event.syncStart = 0;
              event.syncEnd = 0;
              event.isOnline = 1;
              event.useTimer = 0;
              event.usePenalty = 1;
              event.isTeam = eventData.isTeam ? 1 : 0;
              event.lobbyId = eventData.lobbyId;
              event.isPrescripted = 0;
              break;
            case EventType.EVENT_TYPE_LOCAL:
              event.allowPlayerAppend = 1;
              event.autoSeating = 0;
              event.syncStart = 0;
              event.syncEnd = 0;
              event.isOnline = 0;
              event.useTimer = 0;
              event.usePenalty = 1;
              event.isTeam = 0;
              event.isPrescripted = 0;
              break;
            case EventType.EVENT_TYPE_UNSPECIFIED:
            case null:
            case undefined:
            default:
              throw new Error('Invalid event type');
          }

          await this.getModel(TournamentPrizeModel).configure(event, eventData.tournamentPrizes);
          this.repo.em.persist(event);
          return event;
        },
        { propagation: TransactionPropagation.REQUIRED }
      );
      if (eventData.requestId) await this.repo.em.flush();
      await this.repo.em.refresh(createdEvent);
      return { eventId: createdEvent.id };
    };
    const { requestId, ...request } = eventData;
    const result = requestId
      ? await this.getModel(IdempotencyModel).execute(
          `person:${this.repo.meta.personId}`,
          'CreateEvent',
          requestId,
          request,
          create,
          // Retries across an upgrade must match saved fingerprints that included chomboEndsGame.
          // Check both historical values so a completed request returns its original event;
          // new requests still use the current schema, and other parameter changes are rejected.
          [false, true].map((chomboEndsGame) => ({
            ...request,
            rulesetConfig: { ...request.rulesetConfig, chomboEndsGame },
          }))
        )
      : await create(); // Internal model callers do not cross a retrying RPC boundary.
    const grant = () =>
      this.repo.frey.AddRuleForPerson({
        eventId: result.eventId,
        personId: this.repo.meta.personId!,
        ruleName: 'ADMIN_EVENT',
        ruleValue: 1,
      });
    if (!requestId) {
      await grant();
    } else {
      await this.getModel(IdempotencyModel).execute(
        `person:${this.repo.meta.personId}`,
        'CreateEventGrant',
        requestId,
        result,
        async () => {
          const hasGrant = async () =>
            (await this.repo.frey.GetEventAdmins({ eventId: result.eventId })).admins.some(
              (admin) => admin.personId === this.repo.meta.personId
            );
          if (!(await hasGrant())) {
            try {
              await grant();
            } catch (error) {
              // Frey's successful response may have been lost. Reconcile before retrying.
              if (!(await hasGrant())) throw error;
            }
          }
          return result;
        }
      );
    }
    return result;
  }

  async updateEvent(eventData: EventsUpdateEventPayload): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        if (!eventData.event.rulesetConfig) {
          throw new Error('Ruleset configuration is required');
        }

        const event = await this.repo.em.findOneOrFail(
          EventEntity,
          {
            id: eventData.id,
          },
          { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true }
        );
        if (!event) {
          throw new Error(`Event with id ${eventData.id} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (!this.repo.meta.personId || !(await playerModel.isEventAdmin(eventData.id))) {
          throw new Error("You don't have the necessary permissions to update the event");
        }

        const statHost = this.repo.config.sigrunUrl + '/event/' + ID_PLACEHOLDER + '/info';
        if (eventData.event.freeParticipation !== undefined) {
          const free = !!eventData.event.freeParticipation;
          if (
            free &&
            (!event.isOnline ||
              !event.syncStart ||
              event.onlinePlatform !== PlatformType.PLATFORM_TYPE_PANTHEON)
          )
            throw new Error('Free participation requires a Pantheon online tournament');
          if (
            free !== event.freeParticipation &&
            (await this.repo.em.count(SessionEntity, { event: event.id }))
          )
            throw new Error('Cannot change participation after seating has been created');
          event.freeParticipation = free;
        }
        await this.getModel(TournamentPrizeModel).configure(
          event,
          eventData.event.tournamentPrizes
        );
        event.title = eventData.event.title;
        event.description = eventData.event.description;
        event.gameDuration = eventData.event.duration;
        event.timezone = eventData.event.timezone;
        event.isListed = eventData.event.isListed ? 1 : 0;
        event.hideResults = eventData.event.isRatingShown ? 0 : 1;
        event.hideAchievements = eventData.event.achievementsShown ? 0 : 1;
        event.seriesLength = eventData.event.seriesLength;
        event.minGamesCount = eventData.event.minGames;
        const pantheon =
          event.isOnline && event.onlinePlatform === PlatformType.PLATFORM_TYPE_PANTHEON;
        if (pantheon) {
          eventData.event.platformId = PlatformType.PLATFORM_TYPE_PANTHEON;
          eventData.event.allowManualAddReplay = false;
          eventData.event.lobbyId = 0;
          eventData.event.rulesetConfig = normalizePantheonRules(eventData.event.rulesetConfig);
        } else if (eventData.event.platformId === PlatformType.PLATFORM_TYPE_PANTHEON) {
          throw new Error('Create a Pantheon online event to host games');
        }
        this.validateSanmaSettings(
          eventData.event.rulesetConfig,
          event.isOnline ? EventType.EVENT_TYPE_ONLINE : undefined
        );
        if (
          !!event.ruleset.rules.withSanma !== !!eventData.event.rulesetConfig.withSanma &&
          (await this.repo.em.count(SessionEntity, { event: event.id })) > 0
        ) {
          throw new Error('Cannot change player count after sessions have been created');
        }
        event.ruleset = new RulesetEntity('custom', 'custom', eventData.event.rulesetConfig);
        event.allowViewOtherTables = eventData.event.allowViewOtherTables ? 1 : 0;
        event.allowManualAddReplay = eventData.event.allowManualAddReplay ? 1 : 0;
        event.statHost = statHost;
        event.windShuffleMode = eventData.event.windShuffleMode ?? undefined;
        if (
          eventData.event.spectatorDelaySeconds !== undefined &&
          eventData.event.spectatorDelaySeconds !== null
        ) {
          if (
            !Number.isInteger(eventData.event.spectatorDelaySeconds) ||
            eventData.event.spectatorDelaySeconds < 0 ||
            eventData.event.spectatorDelaySeconds > 900
          )
            throw new Error('Spectator delay must be between 0 and 900 seconds');
          event.spectatorDelaySeconds = eventData.event.spectatorDelaySeconds;
        }

        if (
          (this.repo.meta.personId &&
            (
              await this.repo.frey.GetSuperadminFlag({
                personId: this.repo.meta.personId,
              })
            ).isAdmin) ||
          ([PlatformType.PLATFORM_TYPE_TENHOUNET, PlatformType.PLATFORM_TYPE_PANTHEON].some(
            (platform) => platform === eventData.event.platformId
          ) &&
            [
              PlatformType.PLATFORM_TYPE_TENHOUNET,
              PlatformType.PLATFORM_TYPE_PANTHEON,
              PlatformType.PLATFORM_TYPE_UNSPECIFIED,
            ].some(
              (platform) =>
                platform === (event.onlinePlatform ?? PlatformType.PLATFORM_TYPE_UNSPECIFIED)
            ))
        ) {
          event.onlinePlatform = eventData.event.platformId;
        } else if (
          event.isOnline &&
          (!event.onlinePlatform || event.onlinePlatform === PlatformType.PLATFORM_TYPE_UNSPECIFIED)
        ) {
          // fixes online event created by users
          event.onlinePlatform = PlatformType.PLATFORM_TYPE_TENHOUNET;
        }

        if (event.syncStart) {
          // should be a tournament
          event.autoSeating = event.isOnline ? 1 : eventData.event.isPrescripted ? 0 : 1;
          event.isTeam = eventData.event.isTeam ? 1 : 0;
          event.isPrescripted = event.isOnline ? 0 : eventData.event.isPrescripted ? 1 : 0;
        } else if (event.isOnline) {
          // should be online tournament
          event.isTeam = eventData.event.isTeam ? 1 : 0;
          event.lobbyId = eventData.event.lobbyId;
          if (!pantheon && eventData.event.allowPlayerAppend !== undefined) {
            event.allowPlayerAppend = eventData.event.allowPlayerAppend ? 1 : 0;
          }
        } else {
          // should be local event, nothing to update here
        }

        this.repo.em.persist(event);

        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async finishEvent(genericEventPayload: GenericEventPayload): Promise<GenericSuccessResponse> {
    let withPrizes = false;
    const result = await this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, genericEventPayload.eventId, {
          lockMode: LockMode.PESSIMISTIC_WRITE,
          refresh: true,
        });
        if (!event) {
          throw new Error(`Event with id ${genericEventPayload.eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(await playerModel.isEventAdmin(genericEventPayload.eventId))
        ) {
          throw new Error("You don't have the necessary permissions to update the event");
        }

        const prizes = this.getModel(TournamentPrizeModel);
        withPrizes = prizes.hasPrizes(event);
        if (event.finished) return { success: true };
        if (withPrizes) {
          await prizes.checkFinishedSessions(event);
          const { list } = await this.getRatingTable(
            [event.id],
            'rating',
            'desc',
            false,
            true,
            null,
            null
          );
          await prizes.schedule(event, list);
        }
        event.finished = 1;
        this.repo.em.persist(event);

        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
    if (withPrizes)
      await this.getModel(TournamentPrizeModel).deliverPending(genericEventPayload.eventId);
    return result;
  }

  async toggleListed(genericEventPayload: GenericEventPayload): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, genericEventPayload.eventId);
        if (!event) {
          throw new Error(`Event with id ${genericEventPayload.eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(await playerModel.isEventAdmin(genericEventPayload.eventId))
        ) {
          throw new Error("You don't have the necessary permissions to update the event");
        }

        event.isListed = event.isListed === 1 ? 0 : 1;
        this.repo.em.persist(event);

        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async toggleHideResults(
    genericEventPayload: GenericEventPayload
  ): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, genericEventPayload.eventId);
        if (!event) {
          throw new Error(`Event with id ${genericEventPayload.eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(await playerModel.isEventAdmin(genericEventPayload.eventId))
        ) {
          throw new Error("You don't have the necessary permissions to update the event");
        }

        event.hideResults = event.hideResults === 1 ? 0 : 1;
        this.repo.em.persist(event);

        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async toggleHideAchievements(
    genericEventPayload: GenericEventPayload
  ): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, genericEventPayload.eventId);
        if (!event) {
          throw new Error(`Event with id ${genericEventPayload.eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(await playerModel.isEventAdmin(genericEventPayload.eventId))
        ) {
          throw new Error("You don't have the necessary permissions to update the event");
        }

        event.hideAchievements = event.hideAchievements === 1 ? 0 : 1;
        this.repo.em.persist(event);

        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async rebuildScoring(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (!this.repo.meta.personId || !(await playerModel.isEventAdmin(eventId))) {
          throw new Error("You don't have the necessary permissions to update the event");
        }

        return this.rebuildEventScoring(eventId);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  // Internal rebuild used by the authorized API and the scoring worker.
  async rebuildEventScoring(eventId: number) {
    const sessionModel = this.getModel(SessionModel);
    // Lock every existing session before replacing event-wide result/history rows:
    // an active session may otherwise finish while this rebuild is awaiting a lock.
    const locked = await sessionModel.findByEventAndStatus(
      [eventId],
      [],
      0,
      null,
      'id',
      'asc',
      true
    );
    const sessions = locked.filter(
      (session) => session.status === SessionStatus.SESSION_STATUS_FINISHED
    );
    if (sessions.length === 0) {
      return { success: true };
    }
    await this.repo.em.populate(sessions, ['event.ruleset']);

    const resultsModel = this.getModel(SessionResultsModel);
    // Older imported replacement sessions can lack scores for the registered player IDs.
    // Keep their recorded results as the source for rebuilding cumulative history.
    const legacySessionIds = sessions
      .filter((session) =>
        (session.intermediateResults?.playerIds ?? []).some(
          (playerId) => !Number.isFinite(session.intermediateResults?.scores?.[playerId])
        )
      )
      .map((session) => session.id);
    const legacyResults = legacySessionIds.length
      ? await resultsModel.findBySession(legacySessionIds)
      : [];

    await this.repo.em.nativeDelete(SessionResultsEntity, {
      event: eventId,
      ...(legacySessionIds.length ? { session: { $nin: legacySessionIds } } : {}),
    });
    await this.repo.em.nativeDelete(PlayerHistoryEntity, { event: eventId });

    const historyModel = this.getModel(PlayerHistoryModel);
    const lastHistory: Record<number, PlayerHistoryEntity> = {};
    for (const session of sessions) {
      const playerIds = session.intermediateResults?.playerIds ?? [];
      // Finished state already includes the final riichi payout and saved replacements.
      const results = legacySessionIds.includes(session.id)
        ? legacyResults.filter((result) => result.session.id === session.id)
        : resultsModel.calc(
            session.event.ruleset,
            new SessionState(session.event.ruleset, playerIds, session.intermediateResults),
            playerIds,
            eventId,
            session.id
          );
      if (
        results.length !== playerIds.length ||
        results.some(
          (result) =>
            !playerIds.includes(result.playerId) ||
            !Number.isFinite(result.score) ||
            !Number.isFinite(result.place) ||
            !Number.isFinite(result.ratingDelta) ||
            (result.chips != null && !Number.isFinite(result.chips))
        )
      ) {
        throw new Error(`Invalid scoring data for event ${eventId}, session ${session.id}`);
      }
      this.repo.em.persist(results);

      // Accumulate in session order without querying unflushed history rows.
      for (const result of results) {
        let previous = lastHistory[result.playerId];
        if (!previous) {
          previous = new PlayerHistoryEntity();
          previous.playerId = result.playerId;
          previous.event = session.event;
          previous.sessionId = session.id;
          previous.gamesPlayed = 0;
          previous.avgPlace = 0;
          previous.rating = session.event.ruleset.rules.startRating ?? 0;
          previous.chips = 0;
          this.repo.em.persist(previous);
        }

        const item = new PlayerHistoryEntity();
        item.playerId = result.playerId;
        item.event = session.event;
        item.sessionId = session.id;
        item.gamesPlayed = previous.gamesPlayed;
        item.avgPlace = previous.avgPlace;
        item.rating = previous.rating + result.ratingDelta;
        item.chips =
          session.event.ruleset.rules.chipsValue > 0
            ? (previous.chips ?? 0) + (result.chips ?? 0)
            : 0;
        lastHistory[result.playerId] = historyModel.updateAvgPlaceAndGamesCount(item, result.place);
        this.repo.em.persist(lastHistory[result.playerId]);
      }
    }

    return { success: true };
  }

  async getTablesState(
    eventsGetTablesStatePayload: EventsGetTablesStatePayload
  ): Promise<EventsGetTablesStateResponse> {
    return this.repo.em.transactional(
      async () => {
        const eventModel = this.getModel(EventModel);
        const events = await eventModel.findById([eventsGetTablesStatePayload.eventId]);

        if (!events.length) {
          throw new Error(`Event ${eventsGetTablesStatePayload.eventId} not found`);
        }

        const sessionModel = this.getModel(SessionModel);
        const playerModel = this.getModel(PlayerModel);
        const eventRegistrationModel = this.getModel(EventRegistrationModel);

        const personId = this.repo.meta.personId;
        const currentlyPlayedSession = personId
          ? await sessionModel.findByPlayerAndEvent(personId, events[0].id)
          : [];
        const canViewOtherTables =
          events[0].allowViewOtherTables ||
          currentlyPlayedSession.length === 0 ||
          (await playerModel.isEventAdmin(events[0].id)) ||
          (await playerModel.isEventReferee(events[0].id));

        if (!canViewOtherTables) {
          throw new Error(`Viewing other tables is not allowed for this event`);
        }

        const registeredPlayers = await eventRegistrationModel.findByEventId([events[0].id]);
        const seatingPlayers = registeredPlayers.filter((reg) => {
          if (reg.ignoreSeating) {
            return false;
          }
          if (events[0].isPrescripted && !reg.localId) {
            return false;
          }
          return true;
        });

        const tablesCount = events[0].syncStart
          ? Math.max(1, Math.floor(seatingPlayers.length / events[0].ruleset.playerCount))
          : 10;

        const lastGames = await sessionModel.findByEventAndStatus(
          [events[0].id],
          [
            SessionStatus.SESSION_STATUS_FINISHED,
            SessionStatus.SESSION_STATUS_PREFINISHED,
            SessionStatus.SESSION_STATUS_INPROGRESS,
          ],
          0,
          tablesCount,
          'endDate'
        );

        return this._formatTablesState(
          events[0],
          lastGames,
          registeredPlayers,
          eventsGetTablesStatePayload.omitLastRound
        );
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async _formatTablesState(
    event: EventEntity,
    lastGames: SessionEntity[],
    registeredPlayers: EventRegisteredPlayersEntity[],
    omitLastRound = false
  ): Promise<EventsGetTablesStateResponse> {
    if (lastGames.length === 0) {
      return { tables: [] };
    }

    await this.repo.em.populate(lastGames, ['event']);

    const playerModel = this.getModel(PlayerModel);
    const players = (
      await playerModel.findById(registeredPlayers.map((player) => +player.playerId))
    ).reduce(
      (acc, player) => {
        acc[player.id] = filterPersonalDataSingle(player);
        return acc;
      },
      {} as Record<number, PersonEx>
    );

    const replacements = (
      await playerModel.findById(
        registeredPlayers
          .map((player) => (player.replacementId ? +player.replacementId : undefined))
          .filter((id): id is number => id !== undefined)
      )
    ).reduce(
      (acc, player) => {
        acc[player.id] = player;
        return acc;
      },
      {} as Record<number, PersonEx>
    );

    const roundModel = this.getModel(RoundModel);
    const lastRounds = omitLastRound
      ? {}
      : (await roundModel.findBySessionIds(lastGames.map((game) => game.id))).reduce(
          (acc, round) => {
            if (!acc[round.session.id] || acc[round.session.id].id < round.id) {
              acc[round.session.id] = round;
            }

            return acc;
          },
          {} as Record<number, RoundEntity>
        );

    const sessionStates = lastGames.map(
      (game) =>
        new SessionState(
          event.ruleset,
          game.intermediateResults?.playerIds ??
            [...game.players].sort((a, b) => a.order - b.order).map((player) => player.playerId),
          game.intermediateResults
        )
    );

    const sessionModel = this.getModel(SessionModel);
    // TODO: looped db query
    const definalizeFlags = await Promise.all(
      lastGames.map((game) => sessionModel.mayDefinalize(game))
    );

    return {
      tables: lastGames.map((game, gIndex) => {
        const currentScores = sessionStates[gIndex].getScores();
        const chombo = sessionStates[gIndex].getChombo();
        const scores = [...game.players]
          .filter((p) => p.playerId !== GHOST_PLAYER_ID)
          .sort((a, b) => a.order - b.order)
          .map((p) => ({
            playerId: p.playerId,
            score: currentScores[p.playerId],
            chomboCount: chombo[p.playerId],
          }));
        return {
          status:
            game.status === SessionStatus.SESSION_STATUS_PLANNED
              ? SessionStatus.SESSION_STATUS_PLANNED
              : game.status === SessionStatus.SESSION_STATUS_INPROGRESS
                ? SessionStatus.SESSION_STATUS_INPROGRESS
                : game.status === SessionStatus.SESSION_STATUS_PREFINISHED
                  ? SessionStatus.SESSION_STATUS_PREFINISHED
                  : game.status === SessionStatus.SESSION_STATUS_FINISHED
                    ? SessionStatus.SESSION_STATUS_FINISHED
                    : game.status === SessionStatus.SESSION_STATUS_CANCELLED
                      ? SessionStatus.SESSION_STATUS_CANCELLED
                      : SessionStatus.SESSION_STATUS_UNSPECIFIED,
          mayDefinalize: definalizeFlags[gIndex],
          sessionHash: game.representationalHash!,
          tableIndex: game.tableIndex,
          lastRound:
            omitLastRound || !lastRounds[game.id]
              ? null
              : RoundEntity.toMessage(lastRounds[game.id]),
          currentRoundIndex: sessionStates[gIndex].getRound(),
          ...(isOnlineTournament(event)
            ? { currentHonbaCount: sessionStates[gIndex].getHonba() }
            : {}),
          scores,
          players: [...game.players]
            .filter((p) => p.playerId !== GHOST_PLAYER_ID)
            .sort((a, b) => a.order - b.order)
            .map((p) => {
              const reg = registeredPlayers.find((r) => r.playerId === p.playerId)!;
              return {
                id: p.playerId,
                title: (replacements[reg.replacementId!] ?? players[p.playerId]).title,
                localId: reg.localId,
                teamName: reg.teamName,
                tenhouId: (replacements[reg.replacementId!] ?? players[p.playerId]).tenhouId,
                roninId: (replacements[reg.replacementId!] ?? players[p.playerId]).roninId,
                ignoreSeating: !!reg.ignoreSeating,
                replacedBy: reg.replacementId ? replacements[reg.replacementId] : undefined,
                hasAvatar: (replacements[reg.replacementId!] ?? players[p.playerId]).hasAvatar,
                lastUpdate: (replacements[reg.replacementId!] ?? players[p.playerId]).lastUpdate,
              };
            }),
          extraTime: game.extraTime,
        };
      }),
    };
  }

  async startTimer(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, { id: eventId });
        if (!event) throw new Error(`Event ${eventId} not found`);

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(
            (await playerModel.isEventAdmin(eventId)) || (await playerModel.isEventReferee(eventId))
          )
        ) {
          throw new Error("You don't have the necessary permissions to start timer");
        }

        if (event.isOnline && event.syncStart) {
          await this.getModel(PantheonTournamentModel).start(eventId);
          return { success: true };
        }
        if (event.gamesStatus === TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_SEATING_READY) {
          event.gamesStatus = TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_STARTED;
        }

        if (event.isPrescripted) {
          const prescriptEntity = await this.repo.em.findOne(EventPrescriptEntity, {
            event: { id: eventId },
          });

          if (prescriptEntity) {
            prescriptEntity.nextGame++;
            this.repo.em.persist(prescriptEntity);
          }
        }

        event.lastTimer = Math.floor(Date.now() / 1000);
        this.repo.em.persist(event);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getPrescriptedConfig(eventId: number): Promise<EventsGetPrescriptedEventConfigResponse> {
    return this.repo.em.transactional(
      async () => {
        const prescript = await this.repo.em.findOne(EventPrescriptEntity, {
          event: { id: eventId },
        });

        if (!prescript || !prescript.script) {
          return {
            eventId,
            nextSessionIndex: 1,
            prescript: '',
            errors: ['No predefined seating yet'],
          };
        }

        const regModel = this.getModel(EventRegistrationModel);
        const regData = await regModel.findLocalIdsMapByEvent(eventId);

        return {
          eventId,
          nextSessionIndex: prescript.nextGame + 1,
          prescript: prescript.script,
          errors: checkForErrors(unpackScript(prescript.script), regData),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async updatePrescriptedConfig(
    payload: EventsUpdatePrescriptedEventConfigPayload
  ): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, {
          id: payload.eventId,
        });
        if (!event) {
          throw new Error(`Event ${payload.eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (!this.repo.meta.personId || !(await playerModel.isEventAdmin(payload.eventId))) {
          throw new Error(
            "You don't have the necessary permissions to update the prescripted event config"
          );
        }

        const prescript =
          (await this.repo.em.findOne(EventPrescriptEntity, {
            event: { id: payload.eventId },
          })) ?? new EventPrescriptEntity();

        prescript.event = event;
        prescript.script = payload.prescript;
        prescript.nextGame = payload.nextSessionIndex - 1;
        this.repo.em.persist(prescript);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async recalcAchievements(eventId: number): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, { id: eventId });
        if (!event) {
          throw new Error(`Event ${eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (!this.repo.meta.personId || !(await playerModel.isEventAdmin(eventId))) {
          throw new Error("You don't have the necessary permissions to rebuild achievements");
        }

        const achievementsModel = this.getModel(AchievementsModel);
        await achievementsModel.scheduleRebuildAchievements(eventId);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async recalcPlayerStats(eventId: number): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const event = await this.repo.em.findOne(EventEntity, { id: eventId });
        if (!event) {
          throw new Error(`Event ${eventId} not found`);
        }

        // Check if we have rights to update the event
        const playerModel = this.getModel(PlayerModel);
        if (!this.repo.meta.personId || !(await playerModel.isEventAdmin(eventId))) {
          throw new Error("You don't have the necessary permissions to rebuild player stats");
        }

        const playerStatsModel = this.getModel(PlayerStatsModel);
        await playerStatsModel.scheduleRebuildPlayersStats(eventId);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }
}
