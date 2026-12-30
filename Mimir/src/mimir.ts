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

import {
  GenericEventPayload,
  GameConfig,
  GenericSessionPayload,
  GenericSuccessResponse,
  EventData,
} from 'tsclients/proto/atoms.pb.js';
import {
  AddExtraTimePayload,
  AddRefereeNotePayload,
  CallRefereePayload,
  CancelPenaltyPayload,
  ChomboResponse,
  ClearStatCachePayload,
  EventsGetAchievementsPayload,
  EventsGetAchievementsResponse,
  EventsGetAllRegisteredPlayersPayload,
  EventsGetAllRegisteredPlayersResponse,
  EventsGetCurrentSeatingResponse,
  EventsGetEventForEditPayload,
  EventsGetEventForEditResponse,
  EventsGetEventsByIdPayload,
  EventsGetEventsByIdResponse,
  EventsGetEventStatesPayload,
  EventsGetEventStatesResponse,
  EventsGetEventsPayload,
  EventsGetEventsResponse,
  EventsGetGameResponse,
  EventsGetGamesSeriesResponse,
  EventsGetLastGamesPayload,
  EventsGetLastGamesResponse,
  EventsGetPrescriptedEventConfigResponse,
  EventsGetRatingTablePayload,
  EventsGetRatingTableResponse,
  EventsGetRulesetsResponse,
  EventsGetTablesStatePayload,
  EventsGetTablesStateResponse,
  EventsGetTimerStateResponse,
  EventsRegisterPlayerPayload,
  EventsUnregisterPlayerPayload,
  EventsUpdateEventPayload,
  EventsUpdatePlayerReplacementPayload,
  EventsUpdatePlayerSeatingFlagPayload,
  EventsUpdatePlayersLocalIdsPayload,
  EventsUpdatePlayersTeamsPayload,
  EventsUpdatePrescriptedEventConfigPayload,
  GamesAddOnlineReplayPayload,
  GamesAddOnlineReplayResponse,
  GamesAddPenaltyGamePayload,
  GamesAddPenaltyPayload,
  GamesAddRoundPayload,
  GamesAddRoundResponse,
  GamesDropLastRoundPayload,
  GamesCorrectSessionSeatingPayload,
  GamesGetSessionOverviewResponse,
  GamesPreviewRoundPayload,
  GamesPreviewRoundResponse,
  GamesStartGamePayload,
  GetCurrentStatePayload,
  GetCurrentStateResponse,
  Mimir,
  PenaltiesResponse,
  RefereeNotesResponse,
  PlayersGetAllRoundsResponse,
  PlayersGetCurrentSessionsPayload,
  PlayersGetCurrentSessionsResponse,
  PlayersGetLastResultsPayload,
  PlayersGetLastResultsResponse,
  PlayersGetLastRoundByHashResponse,
  PlayersGetLastRoundPayload,
  PlayersGetLastRoundResponse,
  PlayersGetMyEventsPayload,
  PlayersGetMyEventsResponse,
  PlayersGetPlayerPayload,
  PlayersGetPlayerResponse,
  PlayersGetPlayerStatsPayload,
  PlayersGetPlayerStatsResponse,
  SeatingGenerateSwissSeatingPayload,
  SeatingGenerateSwissSeatingResponse,
  SeatingMakeIntervalSeatingPayload,
  SeatingMakePrescriptedSeatingPayload,
  SeatingMakeShuffledSeatingPayload,
  SeatingMakeSwissSeatingPayload,
  TypedGamesAddOnlineReplayPayload,
} from 'tsclients/proto/mimir.pb.js';
import { RulesetEntity } from './entities/Ruleset.entity.js';
import { Context } from './context.js';
import { EventModel } from './models/EventModel.js';
import { Model } from './models/Model.js';
import { AnnualReportModel } from './models/AnnualReportModel.js';
import { GamingModel } from './models/GamingModel.js';
import { IdempotencyModel } from './models/IdempotencyModel.js';
import { SessionModel } from './models/SessionModel.js';
import { PlayerModel } from './models/PlayerModel.js';
import { EventGameSeriesModel } from './models/EventGameSeriesModel.js';
import { PlayerStatsModel } from './models/PlayerStatsModel.js';
import { OnlineSessionModel } from './models/OnlineSessionModel.js';
import { PantheonSessionModel } from './models/PantheonSessionModel.js';
import { PantheonTournamentModel } from './models/PantheonTournamentModel.js';
import { SessionResultsModel } from './models/SessionResultsModel.js';
import { PlayerInSessionModel } from './models/PlayerInSessionModel.js';
import { EventRegistrationModel } from './models/EventRegistrationModel.js';
import { PenaltyModel } from './models/PenaltyModel.js';
import { RefereeNoteModel } from './models/RefereeNoteModel.js';
import { AchievementsModel } from './models/AchievementsModel.js';
import { SeatingModel } from './models/SeatingModel.js';

export const mimirServer: Mimir<Context> = {
  GetAnnualGameReport: (data, context) =>
    Model.getModel(context.repository, AnnualReportModel).report(data),
  RegisterPantheonLobbyPlayers: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).registerLobbyPlayers(data.eventId),
  AddPantheonTournamentBots: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).addBots(data.eventId),
  ListPantheonTournaments: (_data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).list(),
  GetPantheonTournamentLobby: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).lobby(data),
  SetPantheonTournamentReady: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).ready(data),
  UnsetPantheonTournamentReady: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).unready(data),
  AdvancePantheonTournament: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).advance(data),
  ReportPantheonTournamentDisconnect: (data, context) =>
    Model.getModel(context.repository, PantheonTournamentModel).disconnected(data),
  GetGamingRatings: (data, context) =>
    Model.getModel(context.repository, GamingModel).ratings(data),
  GetGamingProfile: (_data, context) => Model.getModel(context.repository, GamingModel).profile(),
  ClaimGamingAchievement: (data, context) =>
    Model.getModel(context.repository, GamingModel).claimAchievement(data),
  RecordGamingSession: (data, context) =>
    Model.getModel(context.repository, GamingModel).record(data),
  RecordFriendlySession: (data, context) =>
    Model.getModel(context.repository, GamingModel).record({ ...data, friendly: true }),
  RecordPracticeSession: (data, context) =>
    Model.getModel(context.repository, GamingModel).record({ ...data, practice: true }),
  GetPantheonEventConfig: (data, context) =>
    Model.getModel(context.repository, PantheonSessionModel).getConfig(data),
  RecordPantheonSession: (data, context) =>
    Model.getModel(context.repository, PantheonSessionModel).record(data),
  GetPantheonSessionHistory: (data, context) =>
    Model.getModel(context.repository, PantheonSessionModel).getHistory(data.sessionHash),
  GetRulesets: function (): EventsGetRulesetsResponse {
    return [
      RulesetEntity.createRuleset('ema'),
      RulesetEntity.createRuleset('ema2025'),
      RulesetEntity.createRuleset('jpmlA'),
      RulesetEntity.createRuleset('wrc'),
      RulesetEntity.createRuleset('tenhounet'),
      RulesetEntity.createRuleset('rrc'),
      RulesetEntity.createRuleset('sanma'),
      RulesetEntity.createRuleset('pantheon'),
    ].reduce(
      (acc, r) => {
        acc.rulesets.push(r.rules);
        acc.rulesetTitles.push(r.title);
        acc.rulesetIds.push(r.baseRuleset);
        return acc;
      },
      { rulesets: [], rulesetIds: [], rulesetTitles: [] } as EventsGetRulesetsResponse
    );
  },

  GetEvents: async function (
    eventsGetEventsPayload: EventsGetEventsPayload,
    context: Context
  ): Promise<EventsGetEventsResponse> {
    const model = Model.getModel(context.repository, EventModel);
    return model.getEvents(eventsGetEventsPayload);
  },

  GetEventsById: async function (
    eventsGetEventsByIdPayload: EventsGetEventsByIdPayload,
    context: Context
  ): Promise<EventsGetEventsByIdResponse> {
    const model = Model.getModel(context.repository, EventModel);
    return model.getEventsById(eventsGetEventsByIdPayload);
  },

  GetEventStates: async function (
    payload: EventsGetEventStatesPayload,
    context: Context
  ): Promise<EventsGetEventStatesResponse> {
    const model = Model.getModel(context.repository, EventModel);
    return model.getEventStates(payload);
  },

  GetMyEvents: async function (
    _playersGetMyEventsPayload: PlayersGetMyEventsPayload,
    context: Context
  ): Promise<PlayersGetMyEventsResponse> {
    if (!context.repository.meta.personId) {
      throw new Error('Not logged in');
    }
    const model = Model.getModel(context.repository, EventModel);
    return model.getMyEvents(context.repository.meta.personId);
  },

  // TODO: remove? looks redundant
  GetGameConfig: async function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GameConfig> {
    const model = Model.getModel(context.repository, EventModel);
    return model.getGameConfig(genericEventPayload);
  },

  GetRatingTable: async function (
    eventsGetRatingTablePayload: EventsGetRatingTablePayload,
    context: Context
  ): Promise<EventsGetRatingTableResponse> {
    const playerModel = Model.getModel(context.repository, PlayerModel);
    const isAdmin: boolean =
      eventsGetRatingTablePayload.eventIdList.length === 1 &&
      (await playerModel.isEventAdmin(eventsGetRatingTablePayload.eventIdList[0]));
    const model = Model.getModel(context.repository, EventModel);
    return model.getRatingTable(
      eventsGetRatingTablePayload.eventIdList,
      eventsGetRatingTablePayload.orderBy,
      eventsGetRatingTablePayload.order === 'asc' ? 'asc' : 'desc',
      isAdmin,
      !!eventsGetRatingTablePayload.onlyMinGames,
      eventsGetRatingTablePayload.dateFrom ?? null,
      eventsGetRatingTablePayload.dateTo ?? null
    );
  },
  GetRecentPublicGames: async function (_, context: Context) {
    return Model.getModel(context.repository, EventModel).getRecentPublicGames();
  },
  GetLastGames: async function (
    eventsGetLastGamesPayload: EventsGetLastGamesPayload,
    context: Context
  ): Promise<EventsGetLastGamesResponse> {
    const model = Model.getModel(context.repository, EventModel);
    return model.getLastGames(eventsGetLastGamesPayload);
  },
  GetGame: async function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<EventsGetGameResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.getFinishedGame(genericSessionPayload.sessionHash);
  },
  GetGamesSeries: async function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<EventsGetGamesSeriesResponse> {
    const seriesModel = Model.getModel(context.repository, EventGameSeriesModel);
    const eventModel = Model.getModel(context.repository, EventModel);
    const event = await eventModel.findById([genericEventPayload.eventId]);
    return { results: await seriesModel.getGamesSeries(event[0]) };
  },
  GetCurrentSessions: async function (
    playersGetCurrentSessionsPayload: PlayersGetCurrentSessionsPayload,
    context: Context
  ): Promise<PlayersGetCurrentSessionsResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.getCurrentGames(playersGetCurrentSessionsPayload);
  },
  GetAllRegisteredPlayers: async function (
    eventsGetAllRegisteredPlayersPayload: EventsGetAllRegisteredPlayersPayload,
    context: Context
  ): Promise<EventsGetAllRegisteredPlayersResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.getAllRegisteredPlayers(eventsGetAllRegisteredPlayersPayload);
  },
  GetTimerState: async function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<EventsGetTimerStateResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.getTimerState(genericEventPayload.eventId);
  },
  GetSessionOverview: async function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<GamesGetSessionOverviewResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.getSessionOverview(genericSessionPayload.sessionHash);
  },
  GetPlayerStats: function (
    playersGetPlayerStatsPayload: PlayersGetPlayerStatsPayload,
    context: Context
  ): Promise<PlayersGetPlayerStatsResponse> {
    const statsModel = Model.getModel(context.repository, PlayerStatsModel);
    return statsModel.getPlayerStats(playersGetPlayerStatsPayload);
  },
  AddRound: async function (
    gamesAddRoundPayload: GamesAddRoundPayload,
    context: Context
  ): Promise<GamesAddRoundResponse> {
    await Model.getModel(context.repository, IdempotencyModel).authenticate();
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.addRound(
      gamesAddRoundPayload.sessionHash,
      gamesAddRoundPayload.roundData,
      gamesAddRoundPayload.roundToken,
      gamesAddRoundPayload.outcomeTimerSecondsRemaining ?? undefined
    );
  },
  PreviewRound: function (
    gamesPreviewRoundPayload: GamesPreviewRoundPayload,
    context: Context
  ): Promise<GamesPreviewRoundResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.previewRound(
      gamesPreviewRoundPayload.sessionHash,
      gamesPreviewRoundPayload.roundData
    );
  },
  AddOnlineReplay: async function (
    gamesAddOnlineReplayPayload: GamesAddOnlineReplayPayload,
    context: Context
  ): Promise<GamesAddOnlineReplayResponse> {
    const onlineModel = Model.getModel(context.repository, OnlineSessionModel);
    return onlineModel.addGame(gamesAddOnlineReplayPayload);
  },
  AddTypedOnlineReplay: function (
    typedGamesAddOnlineReplayPayload: TypedGamesAddOnlineReplayPayload,
    context: Context
  ): Promise<GamesAddOnlineReplayResponse> {
    const onlineModel = Model.getModel(context.repository, OnlineSessionModel);
    return onlineModel.addTypedGame(typedGamesAddOnlineReplayPayload);
  },
  GetLastResults: function (
    playersGetLastResultsPayload: PlayersGetLastResultsPayload,
    context: Context
  ): Promise<PlayersGetLastResultsResponse> {
    const sessionResultsModel = Model.getModel(context.repository, SessionResultsModel);
    return sessionResultsModel.getLastResults(playersGetLastResultsPayload);
  },
  GetEventForEdit: function (
    eventsGetEventForEditPayload: EventsGetEventForEditPayload,
    context: Context
  ): Promise<EventsGetEventForEditResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.getEventForEdit(eventsGetEventForEditPayload);
  },
  CreateEvent: async function (
    eventData: EventData,
    context: Context
  ): Promise<GenericEventPayload> {
    const operations = Model.getModel(context.repository, IdempotencyModel);
    await operations.authenticate();
    if (!eventData.requestId) throw new Error('An idempotency key is required');
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.createEvent(eventData);
  },
  UpdateEvent: function (
    eventsUpdateEventPayload: EventsUpdateEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.updateEvent(eventsUpdateEventPayload);
  },
  FinishEvent: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.finishEvent(genericEventPayload);
  },
  ToggleListed: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.toggleListed(genericEventPayload);
  },
  ToggleHideResults: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.toggleHideResults(genericEventPayload);
  },
  ToggleHideAchievements: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.toggleHideAchievements(genericEventPayload);
  },
  GetLastRound: function (
    playersGetLastRoundPayload: PlayersGetLastRoundPayload,
    context: Context
  ): Promise<PlayersGetLastRoundResponse> {
    const playerInSessionModel = Model.getModel(context.repository, PlayerInSessionModel);
    return playerInSessionModel.getLastRound(playersGetLastRoundPayload);
  },
  GetAllRounds: function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<PlayersGetAllRoundsResponse> {
    const playerInSessionModel = Model.getModel(context.repository, PlayerInSessionModel);
    return playerInSessionModel.getAllRounds(genericSessionPayload);
  },
  GetLastRoundByHash: function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<PlayersGetLastRoundByHashResponse> {
    const playerInSessionModel = Model.getModel(context.repository, PlayerInSessionModel);
    return playerInSessionModel.getLastRoundByHash(genericSessionPayload);
  },
  RebuildScoring: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.rebuildScoring(genericEventPayload.eventId);
  },
  GetTablesState: function (
    eventsGetTablesStatePayload: EventsGetTablesStatePayload,
    context: Context
  ): Promise<EventsGetTablesStateResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.getTablesState(eventsGetTablesStatePayload);
  },
  StartTimer: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.startTimer(genericEventPayload.eventId);
  },
  AddExtraTime: function (
    addExtraTimePayload: AddExtraTimePayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.addExtraTime(addExtraTimePayload);
  },
  RegisterPlayer: function (
    eventsRegisterPlayerPayload: EventsRegisterPlayerPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventRegModel = Model.getModel(context.repository, EventRegistrationModel);
    return eventRegModel.registerPlayer(
      eventsRegisterPlayerPayload.eventId,
      eventsRegisterPlayerPayload.playerId
    );
  },
  UnregisterPlayer: function (
    eventsUnregisterPlayerPayload: EventsUnregisterPlayerPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventRegModel = Model.getModel(context.repository, EventRegistrationModel);
    return eventRegModel.unregisterPlayer(
      eventsUnregisterPlayerPayload.eventId,
      eventsUnregisterPlayerPayload.playerId
    );
  },
  UpdatePlayerSeatingFlag: function (
    eventsUpdatePlayerSeatingFlagPayload: EventsUpdatePlayerSeatingFlagPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventRegModel = Model.getModel(context.repository, EventRegistrationModel);
    return eventRegModel.updatePlayerSeatingFlag(eventsUpdatePlayerSeatingFlagPayload);
  },
  UpdatePlayersLocalIds: function (
    eventsUpdatePlayersLocalIdsPayload: EventsUpdatePlayersLocalIdsPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventRegModel = Model.getModel(context.repository, EventRegistrationModel);
    return eventRegModel.updatePlayersLocalIds(eventsUpdatePlayersLocalIdsPayload);
  },
  UpdatePlayerReplacement: function (
    eventsUpdatePlayerReplacementPayload: EventsUpdatePlayerReplacementPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventRegModel = Model.getModel(context.repository, EventRegistrationModel);
    return eventRegModel.updatePlayerReplacement(eventsUpdatePlayerReplacementPayload);
  },
  UpdatePlayersTeams: function (
    eventsUpdatePlayersTeamsPayload: EventsUpdatePlayersTeamsPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventRegModel = Model.getModel(context.repository, EventRegistrationModel);
    return eventRegModel.updatePlayersTeams(eventsUpdatePlayersTeamsPayload);
  },
  StartGame: async function (
    gamesStartGamePayload: GamesStartGamePayload,
    context: Context
  ): Promise<GenericSessionPayload> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    const operations = Model.getModel(context.repository, IdempotencyModel);
    await operations.authenticate();
    const { requestId, ...request } = gamesStartGamePayload;
    return operations.execute(
      `person:${context.repository.meta.personId}`,
      'StartGame',
      requestId,
      request,
      () => sessionModel.startGame(gamesStartGamePayload, context)
    );
  },
  CancelGame: function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.cancelGame(genericSessionPayload);
  },
  FinalizeSession: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.finalizeGames(genericEventPayload.eventId);
  },
  DropLastRound: function (
    gamesDropLastRoundPayload: GamesDropLastRoundPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.dropLastRound(gamesDropLastRoundPayload);
  },
  CorrectSessionSeating: function (
    payload: GamesCorrectSessionSeatingPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return Model.getModel(context.repository, SessionModel).correctSessionSeating(payload);
  },
  DefinalizeGame: function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.definalizeGame(genericSessionPayload.sessionHash);
  },
  AddPenalty: function (
    gamesAddPenaltyPayload: GamesAddPenaltyPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const penaltyModel = Model.getModel(context.repository, PenaltyModel);
    return penaltyModel.addPenalty(gamesAddPenaltyPayload);
  },
  AddPenaltyGame: function (
    gamesAddPenaltyGamePayload: GamesAddPenaltyGamePayload,
    context: Context
  ): Promise<GenericSessionPayload> {
    const penaltyModel = Model.getModel(context.repository, PenaltyModel);
    return penaltyModel.addPenaltyGame(gamesAddPenaltyGamePayload);
  },
  GetAchievements: function (
    eventsGetAchievementsPayload: EventsGetAchievementsPayload,
    context: Context
  ): Promise<EventsGetAchievementsResponse> {
    const achievementsModel = Model.getModel(context.repository, AchievementsModel);
    return achievementsModel.getAchievements(eventsGetAchievementsPayload);
  },
  GetPlayer: function (
    playersGetPlayerPayload: PlayersGetPlayerPayload,
    context: Context
  ): Promise<PlayersGetPlayerResponse> {
    const playerModel = Model.getModel(context.repository, PlayerModel);
    return playerModel.getPlayer(playersGetPlayerPayload.id);
  },
  GetCurrentSeating: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<EventsGetCurrentSeatingResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.getCurrentSeating(genericEventPayload.eventId);
  },
  MakeShuffledSeating: function (
    seatingMakeShuffledSeatingPayload: SeatingMakeShuffledSeatingPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.makeShuffledSeating(seatingMakeShuffledSeatingPayload);
  },
  MakeSwissSeating: function (
    seatingMakeSwissSeatingPayload: SeatingMakeSwissSeatingPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.makeSwissSeating(seatingMakeSwissSeatingPayload);
  },
  MakeIntervalSeating: function (
    seatingMakeIntervalSeatingPayload: SeatingMakeIntervalSeatingPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.makeIntervalSeating(seatingMakeIntervalSeatingPayload);
  },
  MakePrescriptedSeating: function (
    seatingMakePrescriptedSeatingPayload: SeatingMakePrescriptedSeatingPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.makePrescriptedSeating(seatingMakePrescriptedSeatingPayload);
  },
  GetPrescriptedEventConfig: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<EventsGetPrescriptedEventConfigResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.getPrescriptedConfig(genericEventPayload.eventId);
  },
  UpdatePrescriptedEventConfig: function (
    eventsUpdatePrescriptedEventConfigPayload: EventsUpdatePrescriptedEventConfigPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.updatePrescriptedConfig(eventsUpdatePrescriptedEventConfigPayload);
  },
  ResetSeating: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.resetSeating(genericEventPayload.eventId);
  },
  GenerateSwissSeating: function (
    seatingGenerateSwissSeatingPayload: SeatingGenerateSwissSeatingPayload,
    context: Context
  ): Promise<SeatingGenerateSwissSeatingResponse> {
    const seatingModel = Model.getModel(context.repository, SeatingModel);
    return seatingModel.generateSwissSeating(seatingGenerateSwissSeatingPayload);
  },
  ClearStatCache: function (
    clearStatCachePayload: ClearStatCachePayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const statsModel = Model.getModel(context.repository, PlayerStatsModel);
    return statsModel.invalidatePlayerStats(clearStatCachePayload.playerId);
  },
  ForceFinishGame: function (
    genericSessionPayload: GenericSessionPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const sessionModel = Model.getModel(context.repository, SessionModel);
    return sessionModel.forceFinishGame(genericSessionPayload.sessionHash);
  },
  NotifyPlayersSessionStartsSoon: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const playerModel = Model.getModel(context.repository, PlayerModel);
    return playerModel.notifyGameStartingSoon(genericEventPayload.eventId);
  },
  CallReferee: function (
    callRefereePayload: CallRefereePayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const playerModel = Model.getModel(context.repository, PlayerModel);
    return playerModel.callReferee(callRefereePayload.eventId, callRefereePayload.tableIndex);
  },
  RecalcAchievements: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.recalcAchievements(genericEventPayload.eventId);
  },
  RecalcPlayerStats: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const eventModel = Model.getModel(context.repository, EventModel);
    return eventModel.recalcPlayerStats(genericEventPayload.eventId);
  },
  ListPenalties: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<PenaltiesResponse> {
    const penaltyModel = Model.getModel(context.repository, PenaltyModel);
    return penaltyModel.listPenalties(genericEventPayload.eventId);
  },
  ListRefereeNotes: function (
    payload: GenericEventPayload,
    context: Context
  ): Promise<RefereeNotesResponse> {
    return Model.getModel(context.repository, RefereeNoteModel).listRefereeNotes(payload.eventId);
  },
  AddRefereeNote: function (
    payload: AddRefereeNotePayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return Model.getModel(context.repository, RefereeNoteModel).addRefereeNote(payload);
  },
  CancelPenalty: function (
    cancelPenaltyPayload: CancelPenaltyPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    const penaltyModel = Model.getModel(context.repository, PenaltyModel);
    return penaltyModel.cancelPenalty(cancelPenaltyPayload);
  },
  ListMyPenalties: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<PenaltiesResponse> {
    const penaltyModel = Model.getModel(context.repository, PenaltyModel);
    return penaltyModel.listMyPenalties(
      genericEventPayload.eventId,
      context.repository.meta.personId
    );
  },
  ListChombo: function (
    genericEventPayload: GenericEventPayload,
    context: Context
  ): Promise<ChomboResponse> {
    const penaltyModel = Model.getModel(context.repository, PenaltyModel);
    return penaltyModel.listChombo(genericEventPayload.eventId);
  },
  GetCurrentStateForPlayer: async function (
    getCurrentStatePayload: GetCurrentStatePayload,
    context: Context
  ): Promise<GetCurrentStateResponse> {
    const model = Model.getModel(context.repository, EventModel);
    const gameConfig = await model.getGameConfig({ eventId: getCurrentStatePayload.eventId });
    const eventModel = Model.getModel(context.repository, EventModel);
    const sessions = await eventModel.getCurrentGames({
      eventId: getCurrentStatePayload.eventId,
      playerId: getCurrentStatePayload.playerId,
    });

    return {
      sessions: sessions.sessions,
      config: gameConfig,
    };
  },
};
