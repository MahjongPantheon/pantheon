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
import {
  EventData,
  GameConfig,
  GenericEventPayload,
  GenericSessionPayload,
  GenericSuccessResponse,
  IntermediateResultOfSession,
  WindShuffleMode,
} from 'tsclients/proto/atoms.pb';
import {
  AddExtraTime,
  AddExtraTimePayload,
  AddPenalty,
  AddRound,
  CancelGame,
  CancelPenalty,
  CallReferee,
  ClearStatCache,
  CreateEvent,
  DefinalizeGame,
  DropLastRound,
  EventsGetAllRegisteredPlayersResponse,
  EventsGetEventForEditResponse,
  EventsGetEventsByIdResponse,
  EventsGetEventsPayload,
  EventsGetEventsResponse,
  EventsGetGameResponse,
  EventsGetGamesSeriesResponse,
  EventsGetLastGamesResponse,
  EventsGetRecentPublicGamesResponse,
  EventsGetRatingTablePayload,
  EventsGetRatingTableResponse,
  EventsGetRulesetsResponse,
  EventsGetTablesStatePayload,
  EventsGetTimerStateResponse,
  EventsUpdatePlayersLocalIdsPayload,
  EventsUpdatePlayersTeamsPayload,
  EventsUpdatePrescriptedEventConfigPayload,
  FinalizeSession,
  FinishEvent,
  ForceFinishGame,
  GamesAddPenaltyPayload,
  GamesAddRoundPayload,
  GamesAddRoundResponse,
  GamesGetSessionOverviewResponse,
  GamesPreviewRoundPayload,
  GamesPreviewRoundResponse,
  GenerateSwissSeating,
  GetAllRegisteredPlayers,
  GetAllRounds,
  GetAchievements,
  GetCurrentSeating,
  GetCurrentSessions,
  GetCurrentStateForPlayer,
  GetCurrentStateResponse,
  GetEventForEdit,
  GetEvents,
  GetEventsById,
  GetGame,
  GetGameConfig,
  GetGamesSeries,
  GetLastGames,
  GetRecentPublicGames,
  GetLastResults,
  GetLastRound,
  GetLastRoundByHash,
  GetMyEvents,
  GetPlayer,
  GetPlayerStats,
  GetPrescriptedEventConfig,
  GetRatingTable,
  GetRulesets,
  GetSessionOverview,
  GetTablesState,
  GetTimerState,
  ListChombo,
  ListMyPenalties,
  ListPenalties,
  MakeIntervalSeating,
  MakePrescriptedSeating,
  MakeShuffledSeating,
  MakeSwissSeating,
  NotifyPlayersSessionStartsSoon,
  PenaltiesResponse,
  PlayersGetAllRoundsResponse,
  PlayersGetCurrentSessionsResponse,
  PlayersGetLastResultsResponse,
  PlayersGetLastRoundByHashResponse,
  PlayersGetLastRoundResponse,
  PlayersGetMyEventsResponse,
  PlayersGetPlayerResponse,
  PreviewRound,
  RegisterPlayer,
  RecalcAchievements,
  RecalcPlayerStats,
  RebuildScoring,
  ResetSeating,
  StartGame,
  StartTimer,
  ToggleHideAchievements,
  ToggleHideResults,
  ToggleListed,
  UnregisterPlayer,
  UpdateEvent,
  UpdatePlayerReplacement,
  UpdatePlayerSeatingFlag,
  UpdatePlayersLocalIds,
  UpdatePlayersTeams,
  UpdatePrescriptedEventConfig,
} from 'tsclients/proto/mimir.pb.js';
import { ClientConfiguration } from 'twirpscript';

export class MimirTest {
  protected _config: ClientConfiguration;

  protected _eventId = 1;
  protected _personId = 1;
  protected _authToken = 'test-token';

  setEventId(eventId: number) {
    this._eventId = eventId;
  }

  setPersonId(personId: number) {
    this._personId = personId;
  }

  setAuthToken(authToken: string) {
    this._authToken = authToken;
  }

  constructor() {
    this._config = {
      prefix: '/v2',
      baseURL: 'http://localhost:4301',
    };

    this._config.rpcTransport = async (url, opts) => {
      const headers = new Headers();
      headers.append('X-Auth-Token', this._authToken);
      headers.append('X-Current-Person-Id', this._personId?.toString() ?? '');
      Object.keys(opts.headers ?? {}).forEach((key) => headers.set(key, opts.headers[key]));
      headers.set('X-Current-Event-Id', this._eventId?.toString() ?? '');
      // @ts-expect-error Note: IDE might warn about inconsistent types of opts.body; this is not the case here.
      const resp = await fetch(url, {
        ...opts,
        headers,
      });

      if (!resp.ok) {
        const err = await resp.json();
        // Twirp server error handling
        if (err.code) {
          throw new Error(err.msg + ' - ' + (err.meta?.cause ?? 'cause unknown'));
        }
      }
      return resp;
    };
  }

  async GetRulesets(): Promise<EventsGetRulesetsResponse> {
    return GetRulesets({}, this._config);
  }

  async GetEvents(payload: EventsGetEventsPayload): Promise<EventsGetEventsResponse> {
    return GetEvents(payload, this._config);
  }

  async GetEventsById(eventIds: number[]): Promise<EventsGetEventsByIdResponse> {
    return GetEventsById({ ids: eventIds }, this._config);
  }

  async GetMyEvents(): Promise<PlayersGetMyEventsResponse> {
    return GetMyEvents({}, this._config);
  }

  async GetGameConfig(eventId: number): Promise<GameConfig> {
    return GetGameConfig({ eventId }, this._config);
  }

  async GetRatingTable(
    payload: EventsGetRatingTablePayload
  ): Promise<EventsGetRatingTableResponse> {
    return GetRatingTable(payload, this._config);
  }

  async GetLastGames(
    eventIdList: number[],
    limit: number,
    offset: number
  ): Promise<EventsGetLastGamesResponse> {
    return GetLastGames({ eventIdList, limit, offset }, this._config);
  }

  async GetRecentPublicGames(): Promise<EventsGetRecentPublicGamesResponse> {
    return GetRecentPublicGames({}, this._config);
  }

  async GetGame(sessionHash: string): Promise<EventsGetGameResponse> {
    return GetGame({ sessionHash }, this._config);
  }

  async GetGamesSeries(eventId: number): Promise<EventsGetGamesSeriesResponse> {
    return GetGamesSeries({ eventId }, this._config);
  }

  async GetCurrentSessions(
    playerId: number,
    eventId: number
  ): Promise<PlayersGetCurrentSessionsResponse> {
    return GetCurrentSessions({ playerId, eventId }, this._config);
  }

  async GetAllRegisteredPlayers(
    eventIds: number[]
  ): Promise<EventsGetAllRegisteredPlayersResponse> {
    return GetAllRegisteredPlayers({ eventIds }, this._config);
  }

  async GetTimerState(eventId: number): Promise<EventsGetTimerStateResponse> {
    return GetTimerState({ eventId }, this._config);
  }

  async GetSessionOverview(sessionHash: string): Promise<GamesGetSessionOverviewResponse> {
    return GetSessionOverview({ sessionHash }, this._config);
  }

  async AddRound(payload: GamesAddRoundPayload): Promise<GamesAddRoundResponse> {
    const roundToken =
      payload.roundToken ?? (await this.GetSessionOverview(payload.sessionHash)).nextRoundToken;
    return AddRound({ ...payload, roundToken }, this._config);
  }

  async PreviewRound(payload: GamesPreviewRoundPayload): Promise<GamesPreviewRoundResponse> {
    return PreviewRound(payload, this._config);
  }

  async StartGame(
    eventId: number,
    players: number[],
    requestId: string = randomUUID()
  ): Promise<GenericSessionPayload> {
    return StartGame({ eventId, players, requestId }, this._config);
  }

  async CancelGame(sessionHash: string): Promise<GenericSuccessResponse> {
    return CancelGame({ sessionHash }, this._config);
  }

  async DropLastRound(
    sessionHash: string,
    intermediateResults: IntermediateResultOfSession[],
    cancelResults = false
  ): Promise<GenericSuccessResponse> {
    return DropLastRound({ sessionHash, intermediateResults, cancelResults }, this._config);
  }

  async ForceFinishGame(sessionHash: string): Promise<GenericSuccessResponse> {
    return ForceFinishGame({ sessionHash }, this._config);
  }

  async GetLastResults(playerId: number, eventId: number): Promise<PlayersGetLastResultsResponse> {
    return GetLastResults({ playerId, eventId }, this._config);
  }

  async GetLastRound(playerId: number, eventId: number): Promise<PlayersGetLastRoundResponse> {
    return GetLastRound({ playerId, eventId }, this._config);
  }

  async GetAllRounds(sessionHash: string): Promise<PlayersGetAllRoundsResponse> {
    return GetAllRounds({ sessionHash }, this._config);
  }

  async GetLastRoundByHash(sessionHash: string): Promise<PlayersGetLastRoundByHashResponse> {
    return GetLastRoundByHash({ sessionHash }, this._config);
  }

  async CreateEvent(eventData: EventData): Promise<GenericEventPayload> {
    return CreateEvent(
      { ...eventData, requestId: eventData.requestId ?? randomUUID() },
      this._config
    );
  }

  async GetEventForEdit(eventId: number): Promise<EventsGetEventForEditResponse> {
    return GetEventForEdit({ id: eventId }, this._config);
  }

  async UpdateEvent(eventId: number, eventData: EventData): Promise<GenericSuccessResponse> {
    return UpdateEvent({ id: eventId, event: eventData }, this._config);
  }

  async FinishEvent(eventId: number): Promise<GenericSuccessResponse> {
    return FinishEvent({ eventId }, this._config);
  }

  async RegisterPlayer(eventId: number, playerId: number): Promise<GenericSuccessResponse> {
    return RegisterPlayer({ eventId, playerId }, this._config);
  }

  async UnregisterPlayer(eventId: number, playerId: number): Promise<GenericSuccessResponse> {
    return UnregisterPlayer({ eventId, playerId }, this._config);
  }

  async UpdatePlayerSeatingFlag(
    eventId: number,
    playerId: number,
    ignoreSeating: boolean
  ): Promise<GenericSuccessResponse> {
    return UpdatePlayerSeatingFlag({ eventId, playerId, ignoreSeating }, this._config);
  }

  async ToggleListed(eventId: number): Promise<GenericSuccessResponse> {
    return ToggleListed({ eventId }, this._config);
  }

  async ToggleHideResults(eventId: number): Promise<GenericSuccessResponse> {
    return ToggleHideResults({ eventId }, this._config);
  }

  async ToggleHideAchievements(eventId: number): Promise<GenericSuccessResponse> {
    return ToggleHideAchievements({ eventId }, this._config);
  }

  async UpdatePlayerReplacement(
    eventId: number,
    playerId: number,
    replacementId: number
  ): Promise<GenericSuccessResponse> {
    return UpdatePlayerReplacement({ eventId, playerId, replacementId }, this._config);
  }

  async GetPlayer(playerId: number): Promise<PlayersGetPlayerResponse> {
    return GetPlayer({ id: playerId }, this._config);
  }

  async GetCurrentStateForPlayer(
    eventId: number,
    playerId: number
  ): Promise<GetCurrentStateResponse> {
    return GetCurrentStateForPlayer({ eventId, playerId }, this._config);
  }

  async AddPenalty(payload: GamesAddPenaltyPayload): Promise<GenericSuccessResponse> {
    return AddPenalty(payload, this._config);
  }

  async ListPenalties(eventId: number): Promise<PenaltiesResponse> {
    return ListPenalties({ eventId }, this._config);
  }

  async ListMyPenalties(eventId: number) {
    return ListMyPenalties({ eventId }, this._config);
  }

  async CancelPenalty(penaltyId: number, reason?: string): Promise<GenericSuccessResponse> {
    return CancelPenalty({ penaltyId, reason }, this._config);
  }

  async ListChombo(eventId: number) {
    return ListChombo({ eventId }, this._config);
  }

  async GetCurrentSeating(eventId: number) {
    return GetCurrentSeating({ eventId }, this._config);
  }

  async MakeShuffledSeating(
    eventId: number,
    groupsCount: number,
    seed: number,
    windShuffleMode?: WindShuffleMode
  ) {
    return MakeShuffledSeating({ eventId, groupsCount, seed, windShuffleMode }, this._config);
  }

  async MakeSwissSeating(eventId: number, windShuffleMode?: WindShuffleMode) {
    return MakeSwissSeating({ eventId, windShuffleMode }, this._config);
  }

  async ResetSeating(eventId: number) {
    return ResetSeating({ eventId }, this._config);
  }

  async GenerateSwissSeating(
    eventId: number,
    substituteReplacementPlayers: boolean,
    windShuffleMode?: WindShuffleMode
  ) {
    return GenerateSwissSeating(
      { eventId, substituteReplacementPlayers, windShuffleMode },
      this._config
    );
  }

  async MakeIntervalSeating(eventId: number, step: number, windShuffleMode?: WindShuffleMode) {
    return MakeIntervalSeating({ eventId, step, windShuffleMode }, this._config);
  }

  async MakePrescriptedSeating(eventId: number) {
    return MakePrescriptedSeating({ eventId }, this._config);
  }

  async GetPrescriptedEventConfig(eventId: number) {
    return GetPrescriptedEventConfig({ eventId }, this._config);
  }

  async UpdatePrescriptedEventConfig(payload: EventsUpdatePrescriptedEventConfigPayload) {
    return UpdatePrescriptedEventConfig(payload, this._config);
  }

  async UpdatePlayersLocalIds(
    payload: EventsUpdatePlayersLocalIdsPayload
  ): Promise<GenericSuccessResponse> {
    return UpdatePlayersLocalIds(payload, this._config);
  }

  async UpdatePlayersTeams(
    payload: EventsUpdatePlayersTeamsPayload
  ): Promise<GenericSuccessResponse> {
    return UpdatePlayersTeams(payload, this._config);
  }

  async StartTimer(eventId: number) {
    return StartTimer({ eventId }, this._config);
  }

  async AddExtraTime(payload: AddExtraTimePayload) {
    return AddExtraTime(payload, this._config);
  }

  async GetTablesState(payload: EventsGetTablesStatePayload) {
    return GetTablesState(payload, this._config);
  }

  async FinalizeSession(eventId: number) {
    return FinalizeSession({ eventId }, this._config);
  }

  async DefinalizeGame(sessionHash: string): Promise<GenericSuccessResponse> {
    return DefinalizeGame({ sessionHash }, this._config);
  }

  async RebuildScoring(eventId: number): Promise<GenericSuccessResponse> {
    return RebuildScoring({ eventId }, this._config);
  }

  async RecalcAchievements(eventId: number): Promise<GenericSuccessResponse> {
    return RecalcAchievements({ eventId }, this._config);
  }

  async GetAchievements(eventId: number, achievementsList: string[]) {
    return GetAchievements({ eventId, achievementsList }, this._config);
  }

  async GetPlayerStats(playerId: number, eventId: number) {
    return GetPlayerStats({ playerId, eventIdList: [eventId] }, this._config);
  }

  async RecalcPlayerStats(eventId: number): Promise<GenericSuccessResponse> {
    return RecalcPlayerStats({ eventId }, this._config);
  }

  async ClearStatCache(playerId: number): Promise<GenericSuccessResponse> {
    return ClearStatCache({ playerId }, this._config);
  }

  async NotifyPlayersSessionStartsSoon(eventId: number): Promise<GenericSuccessResponse> {
    return NotifyPlayersSessionStartsSoon({ eventId }, this._config);
  }

  async CallReferee(eventId: number, tableIndex: number): Promise<GenericSuccessResponse> {
    return CallReferee({ eventId, tableIndex }, this._config);
  }
}
