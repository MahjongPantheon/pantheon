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

import { getOnlineShop, buyOnlineShopItem, selectOnlineShopItems } from './models/onlineShop';
import { getAccountStatistics } from './models/accountStatistics';
import {
  getOnlineMessages,
  deliverTournamentPrize,
  getOnlineUnreadCount,
  openOnlineMessage,
  claimOnlineMessage,
  sendOnlineMessage,
  getSentOnlineMessages,
} from './models/onlineMessages';
import { GenericSuccessResponse } from 'tsclients/proto/atoms.pb';
import {
  AccessAddRuleForPersonPayload,
  AccessAddRuleForPersonResponse,
  AccessDeleteRuleForPersonPayload,
  AccessGetEventAdminsPayload,
  AccessGetEventAdminsResponse,
  AccessGetEventRefereesPayload,
  AccessGetEventRefereesResponse,
  AccessGetOwnedEventIdsPayload,
  AccessGetOwnedEventIdsResponse,
  AccessGetSuperadminFlagPayload,
  AccessGetSuperadminFlagResponse,
  AuthApproveRegistrationPayload,
  AuthApproveRegistrationResponse,
  AuthApproveResetPasswordPayload,
  AuthApproveResetPasswordResponse,
  AuthAuthorizePayload,
  AuthAuthorizeResponse,
  AuthChangePasswordPayload,
  AuthChangePasswordResponse,
  AuthMePayload,
  AuthMeResponse,
  AuthQuickAuthorizePayload,
  AuthQuickAuthorizeResponse,
  AuthRequestRegistrationPayload,
  AuthRequestRegistrationResponse,
  AuthRequestResetPasswordPayload,
  AuthRequestResetPasswordResponse,
  DepersonalizePayload,
  E2eCreateAccountsPayload,
  E2eCreateAccountsResponse,
  E2eEventPlayersPayload,
  Frey,
  PersonsCreateAccountPayload,
  PersonsCreateAccountResponse,
  PersonsFindByMajsoulIdsPayload,
  PersonsFindByRoninIdsPayload,
  PersonsFindByTenhouIdsPayload,
  PersonsFindByTenhouIdsResponse,
  PersonsFindByTitlePayload,
  PersonsFindByTitleResponse,
  PersonsGetMajsoulNicknamesPayload,
  PersonsGetMajsoulNicknamesResponse,
  PersonsGetNotificationsSettingsPayload,
  PersonsGetNotificationsSettingsResponse,
  PersonsGetPersonalInfoPayload,
  PersonsGetPersonalInfoResponse,
  PersonsSetNotificationsSettingsPayload,
  PersonsUpdatePersonalInfoPayload,
} from 'tsclients/proto/frey.pb';
import { Context } from './context';
import {
  addRuleForPerson,
  deleteRuleForPerson,
  getEventAdmins,
  getEventReferees,
  getOwnedEventIds,
  getSuperadminFlag,
} from './models/access';
import {
  approveRegistration,
  approveResetPassword,
  authorize,
  changePassword,
  me,
  quickAuthorize,
  requestRegistration,
  requestResetPassword,
} from './models/auth';
import {
  createAccount,
  depersonalizeAccount,
  findByMajsoulAccountId,
  findByRoninIds,
  findByTenhouIds,
  findByTitle,
  getMajsoulNicknames,
  getNotificationsSettings,
  getPersonalInfo,
  setNotificationsSettings,
  updatePersonalInfo,
  updateOnlineNickname,
} from './models/persons';
import { wrapError } from './helpers/errors';
import { e2eCreateAccounts, e2eRegisterPlayers, e2eUnregisterPlayers } from './models/e2e';
import { getOnlineRatings, recordOnlineSession } from './models/onlineRatings';
import { claimGamingAccounts } from './models/gamingMigration';
import { creditGamingAchievement } from './models/achievementRewards';
import { completeOnlineWelcome, getOnlineAccount, refillOnlineCoins } from './models/onlineCoins';
import {
  getOnlineCharacters,
  getPlayerCharacters,
  selectOnlineCharacter,
  transactOnlineTicket,
  updateOnlineOutfit,
  contributeOnlineOutfit,
  buyOnlineMagicTool,
} from './models/onlineCharacters';
import { getTournamentBotPlayers } from './models/tournamentBots';
import {
  registerCodeAccount,
  authorizeCodePhrase,
  requestAccountUpgrade,
  approveAccountUpgrade,
} from './models/codeAccounts';

import {
  declineOnlineChallenge,
  acknowledgeOnlineChallenge,
  startOnlineChallenge,
  finishOnlineChallenge,
} from './models/onlineChallenges';

export const freyClient: Frey<Context> = {
  GetAccountStatistics: (_payload, context) => wrapError(getAccountStatistics(context)),
  UpdateOnlineNickname: (payload, context) =>
    wrapError(updateOnlineNickname(context.db, context.redisClient, payload, context)),
  CreditGamingAchievement: (payload, context) =>
    wrapError(creditGamingAchievement(context, payload)),
  DeliverTournamentPrize: (data, context) => wrapError(deliverTournamentPrize(context, data)),
  GetOnlineMessages: (payload, context) => wrapError(getOnlineMessages(context, payload)),
  GetOnlineUnreadCount: (_payload, context) => wrapError(getOnlineUnreadCount(context)),
  OpenOnlineMessage: (payload, context) => wrapError(openOnlineMessage(context, payload)),
  ClaimOnlineMessage: (payload, context) => wrapError(claimOnlineMessage(context, payload)),
  SendOnlineMessage: (payload, context) => wrapError(sendOnlineMessage(context, payload)),
  GetSentOnlineMessages: (payload, context) => wrapError(getSentOnlineMessages(context, payload)),
  DeclineOnlineCharacterChallenge(payload, context) {
    return wrapError(declineOnlineChallenge(context, payload));
  },
  AcknowledgeOnlineCharacterChallenge(payload, context) {
    return wrapError(acknowledgeOnlineChallenge(context, payload));
  },
  StartOnlineCharacterChallenge(payload, context) {
    return wrapError(startOnlineChallenge(context, payload));
  },
  FinishOnlineCharacterChallenge(payload, context) {
    return wrapError(finishOnlineChallenge(context, payload));
  },
  RegisterCodeAccount(payload, context) {
    return wrapError(registerCodeAccount(context.db, payload));
  },
  AuthorizeCodePhrase(payload, context) {
    return wrapError(authorizeCodePhrase(context.db, payload));
  },
  RequestAccountUpgrade(payload, context) {
    return wrapError(requestAccountUpgrade(context, payload));
  },
  ApproveAccountUpgrade(payload, context) {
    return wrapError(approveAccountUpgrade(context, payload));
  },
  GetTournamentBotPlayers(_payload, context) {
    return wrapError(getTournamentBotPlayers(context));
  },
  GetOnlineShop(_payload, context) {
    return wrapError(getOnlineShop(context));
  },
  BuyOnlineShopItem(payload, context) {
    return wrapError(buyOnlineShopItem(context, payload));
  },
  BuyOnlineMagicTool(payload, context) {
    return wrapError(buyOnlineMagicTool(context, payload));
  },
  SelectOnlineShopItems(payload, context) {
    return wrapError(selectOnlineShopItems(context, payload));
  },
  GetOnlineCharacters(_payload, context) {
    return wrapError(getOnlineCharacters(context));
  },
  GetPlayerCharacters(payload, context) {
    return wrapError(getPlayerCharacters(context, payload));
  },
  BuyOnlineTicket(payload, context) {
    return wrapError(transactOnlineTicket(context, payload, 'buy'));
  },
  SpendOnlineTicket(payload, context) {
    return wrapError(transactOnlineTicket(context, payload, 'spend'));
  },
  SelectOnlineCharacter(payload, context) {
    return wrapError(selectOnlineCharacter(context, payload));
  },
  UnlockOnlineOutfit(payload, context) {
    return wrapError(updateOnlineOutfit(context, { ...payload, bondOutfit: true }, true));
  },
  ContributeOnlineOutfit(payload, context) {
    return wrapError(contributeOnlineOutfit(context, payload));
  },
  SelectOnlineOutfit(payload, context) {
    return wrapError(updateOnlineOutfit(context, payload));
  },
  GetOnlineAccount(_payload, context) {
    return wrapError(getOnlineAccount(context));
  },
  CompleteOnlineWelcome(_payload, context) {
    return wrapError(completeOnlineWelcome(context));
  },
  RefillOnlineCoins(_payload, context) {
    return wrapError(refillOnlineCoins(context));
  },
  GetOnlineRatings(payload, context) {
    return wrapError(getOnlineRatings(context, payload));
  },
  RecordOnlineSession(payload, context) {
    return wrapError(recordOnlineSession(context, payload));
  },
  ClaimGamingAccounts(payload, context) {
    return wrapError(claimGamingAccounts(context, payload));
  },
  RecordGamingCoins(payload, context) {
    return wrapError(recordOnlineSession(context, payload, true));
  },
  E2eCreateAccounts(
    payload: E2eCreateAccountsPayload,
    context: Context
  ): Promise<E2eCreateAccountsResponse> {
    return wrapError(e2eCreateAccounts(context, payload));
  },

  E2eRegisterPlayers(
    payload: E2eEventPlayersPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return wrapError(e2eRegisterPlayers(context, payload));
  },

  E2eUnregisterPlayers(
    payload: E2eEventPlayersPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return wrapError(e2eUnregisterPlayers(context, payload));
  },

  async AddRuleForPerson(
    accessAddRuleForPersonPayload: AccessAddRuleForPersonPayload,
    context: Context
  ): Promise<AccessAddRuleForPersonResponse> {
    return wrapError(
      addRuleForPerson(context.db, context.redisClient, context, accessAddRuleForPersonPayload)
    );
  },

  async ApproveRegistration(
    authApproveRegistrationPayload: AuthApproveRegistrationPayload,
    context: Context
  ): Promise<AuthApproveRegistrationResponse> {
    return wrapError(approveRegistration(context.db, authApproveRegistrationPayload));
  },

  async ApproveResetPassword(
    authApproveResetPasswordPayload: AuthApproveResetPasswordPayload,
    context: Context
  ): Promise<AuthApproveResetPasswordResponse> {
    return wrapError(
      approveResetPassword(context.db, context.redisClient, authApproveResetPasswordPayload)
    );
  },

  async Authorize(
    authAuthorizePayload: AuthAuthorizePayload,
    context: Context
  ): Promise<AuthAuthorizeResponse> {
    return wrapError(authorize(context.db, authAuthorizePayload));
  },

  async ChangePassword(
    authChangePasswordPayload: AuthChangePasswordPayload,
    context: Context
  ): Promise<AuthChangePasswordResponse> {
    return wrapError(changePassword(context.db, context.redisClient, authChangePasswordPayload));
  },

  async CreateAccount(
    personsCreateAccountPayload: PersonsCreateAccountPayload,
    context: Context
  ): Promise<PersonsCreateAccountResponse> {
    return wrapError(
      createAccount(context.db, context.redisClient, personsCreateAccountPayload, context)
    );
  },

  async DeleteRuleForPerson(
    accessDeleteRuleForPersonPayload: AccessDeleteRuleForPersonPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return wrapError(
      deleteRuleForPerson(
        context.db,
        context.redisClient,
        context,
        accessDeleteRuleForPersonPayload
      )
    );
  },

  async DepersonalizeAccount(
    _depersonalizePayload: DepersonalizePayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return wrapError(depersonalizeAccount(context.db, context.redisClient, context));
  },

  async FindByMajsoulAccountId(
    personsFindByMajsoulIdsPayload: PersonsFindByMajsoulIdsPayload,
    context: Context
  ): Promise<PersonsFindByTenhouIdsResponse> {
    return wrapError(findByMajsoulAccountId(context.db, personsFindByMajsoulIdsPayload, context));
  },

  async FindByRoninIds(
    personsFindByRoninIdsPayload: PersonsFindByRoninIdsPayload,
    context: Context
  ): Promise<PersonsFindByTenhouIdsResponse> {
    return wrapError(findByRoninIds(context.db, personsFindByRoninIdsPayload, context));
  },

  async FindByTenhouIds(
    personsFindByTenhouIdsPayload: PersonsFindByTenhouIdsPayload,
    context: Context
  ): Promise<PersonsFindByTenhouIdsResponse> {
    return wrapError(findByTenhouIds(context.db, personsFindByTenhouIdsPayload, context));
  },

  async FindByTitle(
    personsFindByTitlePayload: PersonsFindByTitlePayload,
    context: Context
  ): Promise<PersonsFindByTitleResponse> {
    return wrapError(findByTitle(context.db, personsFindByTitlePayload));
  },

  async GetEventAdmins(
    accessGetEventAdminsPayload: AccessGetEventAdminsPayload,
    context: Context
  ): Promise<AccessGetEventAdminsResponse> {
    return wrapError(getEventAdmins(context.db, accessGetEventAdminsPayload));
  },

  async GetEventReferees(
    accessGetEventRefereesPayload: AccessGetEventRefereesPayload,
    context: Context
  ): Promise<AccessGetEventRefereesResponse> {
    return wrapError(getEventReferees(context.db, accessGetEventRefereesPayload));
  },

  async GetMajsoulNicknames(
    personsGetMajsoulNicknamesPayload: PersonsGetMajsoulNicknamesPayload,
    context: Context
  ): Promise<PersonsGetMajsoulNicknamesResponse> {
    return wrapError(getMajsoulNicknames(context.db, personsGetMajsoulNicknamesPayload));
  },

  async GetNotificationsSettings(
    personsGetNotificationsSettingsPayload: PersonsGetNotificationsSettingsPayload,
    context: Context
  ): Promise<PersonsGetNotificationsSettingsResponse> {
    return wrapError(
      getNotificationsSettings(
        context.db,
        context.redisClient,
        personsGetNotificationsSettingsPayload
      )
    );
  },

  async GetOwnedEventIds(
    accessGetOwnedEventIdsPayload: AccessGetOwnedEventIdsPayload,
    context: Context
  ): Promise<AccessGetOwnedEventIdsResponse> {
    return wrapError(
      getOwnedEventIds(context.db, context.redisClient, context, accessGetOwnedEventIdsPayload)
    );
  },

  async GetPersonalInfo(
    personsGetPersonalInfoPayload: PersonsGetPersonalInfoPayload,
    context: Context
  ): Promise<PersonsGetPersonalInfoResponse> {
    return wrapError(
      getPersonalInfo(context.db, context.redisClient, personsGetPersonalInfoPayload, context)
    );
  },

  async GetSuperadminFlag(
    accessGetSuperadminFlagPayload: AccessGetSuperadminFlagPayload,
    context: Context
  ): Promise<AccessGetSuperadminFlagResponse> {
    return wrapError(
      getSuperadminFlag(context.db, context.redisClient, accessGetSuperadminFlagPayload)
    );
  },

  async Me(_: AuthMePayload, context: Context): Promise<AuthMeResponse> {
    return wrapError(me(context.db, context.redisClient, context));
  },

  async QuickAuthorize(
    authQuickAuthorizePayload: AuthQuickAuthorizePayload,
    context: Context
  ): Promise<AuthQuickAuthorizeResponse> {
    return wrapError(quickAuthorize(context.db, context.redisClient, authQuickAuthorizePayload));
  },

  async RequestRegistration(
    authRequestRegistrationPayload: AuthRequestRegistrationPayload,
    context: Context
  ): Promise<AuthRequestRegistrationResponse> {
    return wrapError(requestRegistration(context.db, authRequestRegistrationPayload));
  },

  async RequestResetPassword(
    authRequestResetPasswordPayload: AuthRequestResetPasswordPayload,
    context: Context
  ): Promise<AuthRequestResetPasswordResponse> {
    return wrapError(
      requestResetPassword(context.db, context.redisClient, authRequestResetPasswordPayload)
    );
  },

  async SetNotificationsSettings(
    personsSetNotificationsSettingsPayload: PersonsSetNotificationsSettingsPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return wrapError(
      setNotificationsSettings(
        context.db,
        context.redisClient,
        personsSetNotificationsSettingsPayload,
        context
      )
    );
  },

  async UpdatePersonalInfo(
    personsUpdatePersonalInfoPayload: PersonsUpdatePersonalInfoPayload,
    context: Context
  ): Promise<GenericSuccessResponse> {
    return wrapError(
      updatePersonalInfo(context.db, context.redisClient, personsUpdatePersonalInfoPayload, context)
    );
  },
};
