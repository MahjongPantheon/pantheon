/*  Forseti: personal area & event control panel
 *  Copyright (C) 2023  o.klimenko aka ctizen
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import { pendingRpc } from '../../../Common/pendingRpc';
import { v4 } from 'uuid';
import {
  GetAnnualGameReport,
  AddExtraTime,
  AddPantheonTournamentBots,
  RegisterPantheonLobbyPlayers,
  AddPenalty,
  AddRefereeNote,
  CancelGame,
  CancelPenalty,
  CreateEvent,
  DefinalizeGame,
  DropLastRound,
  CorrectSessionSeating,
  GetSessionOverview,
  FinalizeSession,
  FinishEvent,
  ForceFinishGame,
  GetAllRegisteredPlayers,
  GetEventForEdit,
  GetEvents,
  GetEventsById,
  GetEventStates,
  GetGameConfig,
  GetPrescriptedEventConfig,
  GetRulesets,
  GetTablesState,
  GetTimerState,
  ListChombo,
  ListPenalties,
  ListRefereeNotes,
  MakeIntervalSeating,
  MakePrescriptedSeating,
  MakeShuffledSeating,
  MakeSwissSeating,
  NotifyPlayersSessionStartsSoon,
  RebuildScoring,
  RecalcAchievements,
  RecalcPlayerStats,
  RegisterPlayer,
  ResetSeating,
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
} from 'tsclients/proto/mimir.pb';
import {
  GetAccountStatistics,
  GetSentOnlineMessages,
  SendOnlineMessage,
  type SendOnlineMessagePayload,
  AddRuleForPerson,
  ApproveRegistration,
  RequestAccountUpgrade,
  ApproveAccountUpgrade,
  ApproveResetPassword,
  Authorize,
  AuthorizeCodePhrase,
  RegisterCodeAccount,
  ChangePassword,
  CreateAccount,
  DeleteRuleForPerson,
  DepersonalizeAccount,
  FindByTitle,
  GetEventAdmins,
  GetOwnedEventIds,
  GetPersonalInfo,
  Me,
  UpdateOnlineNickname,
  GetSuperadminFlag,
  QuickAuthorize,
  RequestRegistration,
  RequestResetPassword,
  UpdatePersonalInfo,
  GetNotificationsSettings,
  SetNotificationsSettings,
  GetEventReferees,
} from 'tsclients/proto/frey.pb';
import { ClientConfiguration } from 'twirpscript';
import {
  EventAdmin,
  EventData,
  EventReferee,
  IntermediateResultOfSession,
  WindShuffleMode,
} from 'tsclients/proto/atoms.pb';
import { handleReleaseTag } from './releaseTags';
import { Analytics } from './analytics';
import { GetLastDay, GetLastMonth, GetLastYear } from 'tsclients/proto/hugin.pb';
import { env } from '../env';

export class ApiService {
  getAnnualGameReport(startYear: number, endYear: number) {
    return GetAnnualGameReport({ startYear, endYear }, this._clientConfMimir);
  }

  getAccountStatistics() {
    return GetAccountStatistics({}, this._clientConfFrey);
  }

  getLoginIdentity() {
    return Me({}, this._clientConfFrey);
  }

  updateOnlineNickname(nickname: string) {
    return UpdateOnlineNickname({ nickname }, this._clientConfFrey);
  }
  getSentOnlineMessages(beforeId = 0) {
    return GetSentOnlineMessages({ beforeId }, this._clientConfFrey);
  }

  sendOnlineMessage(payload: SendOnlineMessagePayload) {
    return SendOnlineMessage(payload, this._clientConfFrey);
  }
  private _authToken: string | null = null;
  private _personId: string | null = null;
  private _eventId: string | null = null;
  private _analytics: Analytics | null = null;
  private readonly _clientConfMimir: ClientConfiguration = {
    prefix: '/v2',
  };
  private readonly _clientConfFrey: ClientConfiguration = {
    prefix: '/v2',
  };
  private readonly _clientConfHugin: ClientConfiguration = {
    prefix: '/v2',
  };

  setAnalytics(analytics: Analytics) {
    this._analytics = analytics;
    return this;
  }

  setEventId(eventId: number) {
    this._eventId = eventId ? eventId.toString() : '';
    return this;
  }

  setCredentials(personId: number, token: string) {
    this._authToken = token;
    this._personId = (personId || 0).toString();

    const headers = new Headers();
    headers.append('X-Auth-Token', this._authToken ?? '');
    headers.append('X-Current-Person-Id', this._personId ?? '');

    this._clientConfMimir.baseURL = env.urls.mimir;
    this._clientConfFrey.baseURL = env.urls.frey;
    this._clientConfHugin.baseURL = env.urls.hugin;
    this._clientConfFrey.rpcTransport = (url, opts) => {
      Object.keys(opts.headers ?? {}).forEach((key) => headers.set(key, opts.headers[key]));
      headers.set('X-Current-Event-Id', this._eventId ?? '');
      // @ts-expect-error TODO: fix body type; update node & typings?
      return fetch(url, {
        ...opts,
        headers,
      })
        .then(handleReleaseTag)
        .then((resp) => {
          if (!resp.ok) {
            return resp
              .clone()
              .json()
              .then((err) => {
                // Twirp server error handling
                if (err.code && err.code === 'internal' && err.meta && err.meta.cause) {
                  fetch(env.urls.hugin, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      source: 'Forseti [twirp]',
                      error: `From: ${
                        typeof window !== 'undefined' && window.location.href
                      } | To: ${url} | Details: ${err.meta.cause}`,
                    }),
                  });
                  throw new Error(err.meta.cause);
                }
                return resp;
              });
          }
          return resp;
        });
    };

    this._clientConfMimir.rpcTransport = this._clientConfFrey.rpcTransport;
    this._clientConfHugin.rpcTransport = this._clientConfFrey.rpcTransport;
  }

  getAllPlayers(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetAllRegisteredPlayers' });
    return GetAllRegisteredPlayers({ eventIds: [eventId] }, this._clientConfMimir).then(
      (val) => val.players
    );
  }

  registerLobbyPlayers(eventId: number) {
    return RegisterPantheonLobbyPlayers({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  addTournamentBots(eventId: number) {
    return AddPantheonTournamentBots({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  getTablesState(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetTablesState' });
    return GetTablesState({ eventId, omitLastRound: false }, this._clientConfMimir).then(
      (v) => v.tables
    );
  }

  quickAuthorize() {
    if (!this._personId || !this._authToken) {
      return Promise.reject();
    }
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'QuickAuthorize' });
    return QuickAuthorize(
      {
        personId: parseInt(this._personId, 10),
        authToken: this._authToken,
      },
      this._clientConfFrey
    ).then((v) => v.authSuccess);
  }

  authorize(email: string, password: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'Authorize' });
    return Authorize({ email, password }, this._clientConfFrey);
  }

  authorizeCodePhrase(passphrase: string) {
    return AuthorizeCodePhrase({ passphrase }, this._clientConfFrey);
  }

  registerCodeAccount(username: string) {
    return RegisterCodeAccount({ username }, this._clientConfFrey);
  }

  requestRegistration(email: string, title: string, password: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'RequestRegistration' });
    return RequestRegistration({ email, title, password }, this._clientConfFrey);
  }

  confirmRegistration(code: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ApproveRegistration' });
    return ApproveRegistration({ approvalCode: code }, this._clientConfFrey);
  }

  requestAccountUpgrade(email: string, title: string, password: string) {
    return RequestAccountUpgrade({ email, title, password }, this._clientConfFrey);
  }

  confirmAccountUpgrade(code: string) {
    return ApproveAccountUpgrade({ approvalCode: code }, this._clientConfFrey);
  }

  requestPasswordRecovery(email: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'RequestResetPassword' });
    return RequestResetPassword({ email }, this._clientConfFrey);
  }

  approvePasswordRecovery(email: string, resetToken: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ApproveResetPassword' });
    return ApproveResetPassword({ email, resetToken }, this._clientConfFrey);
  }

  changePassword(email: string, password: string, newPassword: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ChangePassword' });
    return ChangePassword({ email, password, newPassword }, this._clientConfFrey);
  }

  getCountries(): Promise<{
    countries: Array<{ code: string; name: string }>;
    preferredByIp: string;
  }> {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetCountries' });
    return fetch(env.urls.meili, {
      method: 'post',
      body: JSON.stringify({ ip: '', action: 'get_countries' }),
    }).then((res) => {
      if (!res.ok) {
        throw new Error(`Meili request failed: HTTP ${res.status}`);
      }
      return res.json();
    });
  }

  getPersonalInfo(personId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetPersonalInfo' });
    return GetPersonalInfo({ ids: [personId] }, this._clientConfFrey).then(
      (resp) => resp.people[0]
    );
  }

  depersonalizeAccount() {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'DepersonalizeMyAccount' });
    return DepersonalizeAccount({}, this._clientConfFrey);
  }

  updatePersonalInfo(
    id: number,
    title: string,
    country: string,
    city: string,
    email: string,
    phone: string,
    tenhouId: string,
    hasAvatar: boolean,
    avatarData: string,
    msNickname: string,
    msFriendId: number,
    msAccountId: number,
    roninId: string,
    nickname?: string
  ) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdatePersonalInfo' });
    return UpdatePersonalInfo(
      {
        id,
        title,
        country,
        city,
        email,
        phone,
        tenhouId,
        hasAvatar,
        avatarData,
        msNickname,
        msFriendId,
        msAccountId,
        roninId,
        nickname,
      },
      this._clientConfFrey
    ).then((resp) => resp.success);
  }

  getManagedEventIds(personId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetOwnedEventIds' });
    return GetOwnedEventIds({ personId }, this._clientConfFrey).then((r) => r.eventIds);
  }

  getSuperadminFlag(personId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetSuperadminFlag' });
    return GetSuperadminFlag({ personId }, this._clientConfFrey).then((r) => r.isAdmin);
  }

  getEvents(limit: number, offset: number, filterUnlisted: boolean, onlyOngoing = false) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetEvents' });
    return GetEvents(
      { limit, offset, filter: '', filterUnlisted, onlyOngoing },
      this._clientConfMimir
    );
  }

  getEventStates(ids: number[]) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetEventStates' });
    return GetEventStates({ ids }, this._clientConfMimir).then((r) => r.events);
  }

  getEventsById(ids: number[]) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetEventsById' });
    return GetEventsById({ ids }, this._clientConfMimir).then((r) => r.events);
  }

  getEventAdmins(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetEventAdmins' });
    return GetEventAdmins({ eventId }, this._clientConfFrey).then((r) => r.admins);
  }

  getEventReferees(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetEventReferees' });
    return GetEventReferees({ eventId }, this._clientConfFrey).then((r) => r.referees);
  }

  rebuildScoring(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'RebuildScoring' });
    return RebuildScoring({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  toggleHideResults(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ToggleHideResults' });
    return ToggleHideResults({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  toggleListed(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ToggleListed' });
    return ToggleListed({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  finishEvent(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'FinishEvent' });
    return FinishEvent({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  recalcAchievements(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'RecalcAchievements' });
    return RecalcAchievements({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  recalcPlayerStats(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'RecalcPlayerStats' });
    return RecalcPlayerStats({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  getEventForEdit(id: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetEventForEdit' });
    return GetEventForEdit({ id }, this._clientConfMimir);
  }

  updateEvent(id: number, event: EventData) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdateEvent' });
    return UpdateEvent({ id, event }, this._clientConfMimir).then((r) => r.success);
  }

  createEvent(event: EventData) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'CreateEvent' });
    return pendingRpc(`CreateEvent:${this._personId}`, event, v4, (requestId) =>
      CreateEvent({ ...event, requestId }, this._clientConfMimir)
    ).then((r) => r.eventId);
  }

  getRulesets() {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetRulesets' });
    return GetRulesets({}, this._clientConfMimir).then((r) => {
      const rulesets = [];
      for (let i = 0; i < r.rulesets.length; i++) {
        rulesets.push({
          id: r.rulesetIds[i],
          title: r.rulesetTitles[i],
          rules: r.rulesets[i],
        });
      }
      return rulesets;
    });
  }

  getTimezones(): Promise<{ timezones: string[]; preferredById: string }> {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetTimezones' });
    return fetch(env.urls.meili, {
      method: 'post',
      body: JSON.stringify({ ip: '', action: 'get_timezones' }),
    }).then((res) => {
      if (!res.ok) {
        throw new Error(`Meili request failed: HTTP ${res.status}`);
      }
      return res.json();
    });
  }

  getGameConfig(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetGameConfig' });
    return GetGameConfig({ eventId }, this._clientConfMimir);
  }

  getTimerState(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetTimerState' });
    return GetTimerState({ eventId }, this._clientConfMimir);
  }

  getPenalties(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ListPenalties' });
    return ListPenalties({ eventId }, this._clientConfMimir);
  }

  getRefereeNotes(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ListRefereeNotes' });
    return ListRefereeNotes({ eventId }, this._clientConfMimir);
  }

  addRefereeNote(eventId: number, content: string, playerId?: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'AddRefereeNote' });
    return AddRefereeNote({ eventId, content, playerId }, this._clientConfMimir).then(
      (response) => response.success
    );
  }

  getChombo(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ListChombo' });
    return ListChombo({ eventId }, this._clientConfMimir);
  }

  addPenalty(eventId: number, playerId: number, amount: number, reason: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'AddPenalty' });
    return AddPenalty({ eventId, playerId, amount, reason }, this._clientConfMimir).then(
      (r) => r.success
    );
  }

  cancelPenalty(penaltyId: number, reason: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'CancelPenalty' });
    return CancelPenalty({ penaltyId, reason }, this._clientConfMimir).then((r) => r.success);
  }

  updateSeatingFlag(playerId: number, eventId: number, ignoreSeating: boolean) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdatePlayerSeatingFlag' });
    return UpdatePlayerSeatingFlag(
      { playerId, eventId, ignoreSeating },
      this._clientConfMimir
    ).then((r) => r.success);
  }

  registerPlayer(playerId: number, eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'RegisterPlayer' });
    return RegisterPlayer({ eventId, playerId }, this._clientConfMimir).then((r) => r.success);
  }

  unregisterPlayer(playerId: number, eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UnregisterPlayer' });
    return UnregisterPlayer({ eventId, playerId }, this._clientConfMimir).then((r) => r.success);
  }

  findByTitle(query: string, includeCodeAccounts = false) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'FindByTitle' });
    return FindByTitle(
      { query, ...(includeCodeAccounts ? { includeCodeAccounts: true } : {}) },
      this._clientConfFrey
    ).then((r) => r.people);
  }

  addEventAdmin(playerId: number, eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'AddRuleForPerson' });
    return AddRuleForPerson(
      {
        personId: playerId,
        eventId,
        ruleName: 'ADMIN_EVENT',
        ruleValue: 1,
      },
      this._clientConfFrey
    ).then((r) => r.ruleId);
  }

  removeEventAdmin(ruleId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'DeleteRuleForPerson' });
    return DeleteRuleForPerson({ ruleId }, this._clientConfFrey).then((r) => r.success);
  }

  getIsEventReferee(playerId: number, eventId: number) {
    return GetEventReferees({ eventId }, this._clientConfFrey).then(
      (v) => !!v.referees.find((r: EventReferee) => r.personId === playerId)
    );
  }

  getIsEventAdmin(playerId: number, eventId: number) {
    return GetEventAdmins({ eventId }, this._clientConfFrey).then(
      (v) => !!v.admins.find((r: EventAdmin) => r.personId === playerId)
    );
  }

  addEventReferee(playerId: number, eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'AddRuleForPerson' });
    return AddRuleForPerson(
      {
        personId: playerId,
        eventId,
        ruleName: 'REFEREE_FOR_EVENT',
        ruleValue: 1,
      },
      this._clientConfFrey
    ).then((r) => r.ruleId);
  }

  removeEventReferee(ruleId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'DeleteRuleForPerson' });
    return DeleteRuleForPerson({ ruleId }, this._clientConfFrey).then((r) => r.success);
  }

  updatePlayerReplacement(playerId: number, eventId: number, replacementId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdatePlayerReplacement' });
    return UpdatePlayerReplacement(
      { playerId, replacementId, eventId },
      this._clientConfMimir
    ).then((r) => r.success);
  }

  updateLocalIds(eventId: number, idMap: Record<number, number>) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdatePlayersLocalIds' });
    return UpdatePlayersLocalIds(
      {
        eventId,
        idsToLocalIds: Object.keys(idMap).map((k) => {
          const playerId = typeof k === 'number' ? k : parseInt(k, 10);
          return { playerId, localId: idMap[playerId] };
        }),
      },
      this._clientConfMimir
    ).then((r) => r.success);
  }

  updateTeamNames(eventId: number, teamMap: Record<number, string>) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdatePlayersTeams' });
    return UpdatePlayersTeams(
      {
        eventId,
        idsToTeamNames: Object.keys(teamMap).map((k) => {
          const playerId = typeof k === 'number' ? k : parseInt(k, 10);
          return { playerId, teamName: teamMap[playerId] };
        }),
      },
      this._clientConfMimir
    ).then((r) => r.success);
  }

  cancelLastRound(
    sessionHash: string,
    intermediateResults: IntermediateResultOfSession[],
    cancelResults = false
  ) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'DropLastRound' });
    return DropLastRound(
      { sessionHash, intermediateResults, ...(cancelResults ? { cancelResults: true } : {}) },
      this._clientConfMimir
    ).then((r) => r.success);
  }

  cancelGame(sessionHash: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'CancelGame' });
    return CancelGame({ sessionHash }, this._clientConfMimir).then((r) => r.success);
  }

  getSessionOverview(sessionHash: string) {
    return GetSessionOverview({ sessionHash }, this._clientConfMimir);
  }

  correctSessionSeating(sessionHash: string, playerIds: number[], nextRoundToken: string) {
    return CorrectSessionSeating(
      { sessionHash, playerIds, nextRoundToken },
      this._clientConfMimir
    ).then((response) => response.success);
  }

  definalizeGame(sessionHash: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'DefinalizeGame' });
    return DefinalizeGame({ sessionHash }, this._clientConfMimir).then((r) => r.success);
  }

  startTimer(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'StartTimer' });
    return StartTimer({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  addExtraTime(sessionHashList: string[], extraTime: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'AddExtraTime' });
    return AddExtraTime({ sessionHashList, extraTime }, this._clientConfMimir).then(
      (r) => r.success
    );
  }

  notifyPlayers(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'NotifyPlayers' });
    return NotifyPlayersSessionStartsSoon({ eventId }, this._clientConfMimir).then(
      (r) => r.success
    );
  }

  toggleResults(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ToggleHideResults' });
    return ToggleHideResults({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  toggleAchievements(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ToggleHideAchievements' });
    return ToggleHideAchievements({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  approveResults(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'FinalizeSession' });
    return FinalizeSession({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  makeShuffledSeating(eventId: number, windShuffleMode: WindShuffleMode) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'MakeShuffledSeating' });
    return MakeShuffledSeating(
      {
        eventId,
        groupsCount: 1,
        seed: Math.floor(Math.random() * 1_000_000) % 1_000_000,
        windShuffleMode,
      },
      this._clientConfMimir
    )
      .then((r) => r.success)
      .catch(() => {
        // Seating took too long, nginx dropped connection, let's wait a bit
        return new Promise((resolve) => {
          setTimeout(() => resolve(true), 3000);
        });
      });
  }

  makeIntervalSeating(eventId: number, interval: number, windShuffleMode: WindShuffleMode) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'MakeIntervalSeating' });
    return MakeIntervalSeating({ eventId, step: interval, windShuffleMode }, this._clientConfMimir)
      .then((r) => r.success)
      .catch(() => {
        // Seating took too long, nginx dropped connection, let's wait a bit
        return new Promise((resolve) => {
          setTimeout(() => resolve(true), 3000);
        });
      });
  }

  makeSwissSeating(eventId: number, windShuffleMode: WindShuffleMode) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'MakeSwissSeating' });
    return MakeSwissSeating({ eventId, windShuffleMode }, this._clientConfMimir)
      .then((r) => r.success)
      .catch(() => {
        // Seating took too long, nginx dropped connection, let's wait a bit
        return new Promise((resolve) => {
          setTimeout(() => resolve(true), 3000);
        });
      });
  }

  makePrescriptedSeating(eventId: number, windShuffleMode: WindShuffleMode) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'MakePrescriptedSeating' });
    return MakePrescriptedSeating({ eventId, windShuffleMode }, this._clientConfMimir)
      .then((r) => r.success)
      .catch(() => {
        // Seating took too long, nginx dropped connection, let's wait a bit
        return new Promise((resolve) => {
          setTimeout(() => resolve(true), 3000);
        });
      });
  }

  resetSeating(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ResetSeating' });
    return ResetSeating({ eventId }, this._clientConfMimir).then((r) => r.success);
  }

  forceFinish(sessionHash: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'ForceFinishGame' });
    return ForceFinishGame({ sessionHash }, this._clientConfMimir).then((r) => r.success);
  }

  getPrescriptedEventConfig(eventId: number) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'GetPrescriptedEventConfig' });
    return GetPrescriptedEventConfig({ eventId }, this._clientConfMimir);
  }

  updatePrescriptedEventConfig(eventId: number, nextSessionIndex: number, prescript: string) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'UpdatePrescriptedEventConfig' });
    return UpdatePrescriptedEventConfig(
      {
        eventId,
        nextSessionIndex,
        prescript,
      },
      this._clientConfMimir
    ).then((r) => r.success);
  }

  createAccount(
    email: string,
    title: string,
    password: string,
    city: string,
    country: string,
    phone: string,
    tenhouId: string,
    roninId: string,
    nickname?: string
  ) {
    this._analytics?.track(Analytics.LOAD_STARTED, { method: 'CreateAccount' });
    return CreateAccount(
      { email, title, password, city, country, phone, tenhouId, roninId, nickname },
      this._clientConfFrey
    ).then((r) => r.personId);
  }

  getLastDayStats() {
    return GetLastDay({}, this._clientConfHugin).then((r) => r.data);
  }

  getLastMonthStats() {
    return GetLastMonth({}, this._clientConfHugin).then((r) => r.data);
  }

  getLastYearStats() {
    return GetLastYear({}, this._clientConfHugin).then((r) => r.data);
  }

  getNotificationsSettings(personId: number) {
    return GetNotificationsSettings({ personId }, this._clientConfFrey).then((r) => {
      let notifications = {};
      try {
        notifications = JSON.parse(r.notifications);
      } catch {
        notifications = {};
      }
      return { id: r.telegramId, notifications };
    });
  }

  setNotificationsSettings(
    personId: number,
    telegramId: string,
    notifications: Record<string, any>
  ) {
    for (const i in notifications) {
      if (notifications[i] === false) {
        notifications[i] = 0;
      }
      if (notifications[i] === true) {
        notifications[i] = 1;
      }
    }
    return SetNotificationsSettings(
      { personId, telegramId, notifications: JSON.stringify(notifications) },
      this._clientConfFrey
    ).then((r) => r.success);
  }
}
