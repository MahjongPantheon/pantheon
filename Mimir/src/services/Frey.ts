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

import { ClientConfiguration } from 'twirpscript';
import { ConfigService } from './Config.js';
import { MetaService } from './Meta.js';
import {
  ClaimGamingAccounts,
  DeliverTournamentPrize,
  type DeliverTournamentPrizePayload,
  CreditGamingAchievement,
  type CreditGamingAchievementPayload,
  GetTournamentBotPlayers,
  RecordGamingCoins,
  type GamingAccountsClaimPayload,
  type RecordOnlineSessionPayload,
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
  AddRuleForPerson,
  ApproveRegistration,
  ApproveResetPassword,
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
  Authorize,
  AuthQuickAuthorizePayload,
  AuthQuickAuthorizeResponse,
  AuthRequestRegistrationPayload,
  AuthRequestRegistrationResponse,
  AuthRequestResetPasswordPayload,
  AuthRequestResetPasswordResponse,
  ChangePassword,
  CreateAccount,
  DeleteRuleForPerson,
  DepersonalizeAccount,
  DepersonalizePayload,
  FindByMajsoulAccountId,
  FindByRoninIds,
  FindByTenhouIds,
  FindByTitle,
  GetEventAdmins,
  GetEventReferees,
  GetMajsoulNicknames,
  GetNotificationsSettings,
  GetOwnedEventIds,
  GetPersonalInfo,
  GetSuperadminFlag,
  Me,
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
  QuickAuthorize,
  RequestRegistration,
  RequestResetPassword,
  SetNotificationsSettings,
  UpdatePersonalInfo,
} from 'tsclients/proto/frey.pb.js';
import { GenericSuccessResponse } from 'tsclients/proto/atoms.pb.js';

export class FreyService {
  private readonly gamingConfig: ClientConfiguration;
  protected _config: ClientConfiguration;

  constructor(config: ConfigService, meta: MetaService) {
    this._config = {
      prefix: '/v2',
      baseURL: config.freyUrl,
    };

    this._config.rpcTransport = async (url, opts) => {
      const headers = new Headers();
      headers.append('X-Auth-Token', meta.authToken ?? '');
      headers.append('X-Current-Person-Id', meta.personId?.toString() ?? '');
      Object.keys(opts.headers ?? {}).forEach((key) => headers.set(key, opts.headers[key]));
      headers.set('X-Current-Event-Id', meta.currentEventId?.toString() ?? '');
      // @ts-expect-error Note: IDE might warn about inconsistent types of opts.body; this is not the case here.
      const resp = await fetch(url, {
        ...opts,
        headers,
      });

      if (!resp.ok) {
        const err = await resp.clone().json();
        // Twirp server error handling
        if (err.code && err.code === 'internal' && err.meta && err.meta.cause) {
          fetch(config.huginUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: 'Mimir [twirp]',
              error: `To: ${url} | Details: ${err.meta.cause}`,
            }),
          });
          throw new Error(err.meta.cause);
        }
      }
      return resp;
    };
    this.gamingConfig = {
      ...this._config,
      rpcTransport: (url, options) =>
        fetch(url, {
          ...options,
          body: options.body instanceof Uint8Array ? new Uint8Array(options.body) : options.body,
          headers: { ...options.headers, 'X-Internal-Query-Secret': config.internalQuerySecret },
          signal: AbortSignal.timeout(10000),
        }),
    };
  }

  DeliverTournamentPrize(payload: DeliverTournamentPrizePayload) {
    return DeliverTournamentPrize(payload, this.gamingConfig);
  }

  ClaimGamingAccounts(payload: GamingAccountsClaimPayload) {
    return ClaimGamingAccounts(payload, this.gamingConfig);
  }

  CreditGamingAchievement(payload: CreditGamingAchievementPayload) {
    return CreditGamingAchievement(payload, this.gamingConfig);
  }

  GetTournamentBotPlayers() {
    return GetTournamentBotPlayers({}, this.gamingConfig);
  }

  RecordGamingCoins(payload: RecordOnlineSessionPayload) {
    return RecordGamingCoins(payload, this.gamingConfig);
  }

  RequestRegistration(
    authRequestRegistrationPayload: AuthRequestRegistrationPayload
  ): Promise<AuthRequestRegistrationResponse> {
    return RequestRegistration(authRequestRegistrationPayload, this._config);
  }

  ApproveRegistration(
    authApproveRegistrationPayload: AuthApproveRegistrationPayload
  ): Promise<AuthApproveRegistrationResponse> {
    return ApproveRegistration(authApproveRegistrationPayload, this._config);
  }

  Authorize(authAuthorizePayload: AuthAuthorizePayload): Promise<AuthAuthorizeResponse> {
    return Authorize(authAuthorizePayload, this._config);
  }

  QuickAuthorize(
    authQuickAuthorizePayload: AuthQuickAuthorizePayload
  ): Promise<AuthQuickAuthorizeResponse> {
    return QuickAuthorize(authQuickAuthorizePayload, this._config);
  }

  Me(authMePayload: AuthMePayload): Promise<AuthMeResponse> {
    return Me(authMePayload, this._config);
  }

  DepersonalizeAccount(
    depersonalizePayload: DepersonalizePayload
  ): Promise<GenericSuccessResponse> {
    return DepersonalizeAccount(depersonalizePayload, this._config);
  }

  ChangePassword(
    authChangePasswordPayload: AuthChangePasswordPayload
  ): Promise<AuthChangePasswordResponse> {
    return ChangePassword(authChangePasswordPayload, this._config);
  }

  RequestResetPassword(
    authRequestResetPasswordPayload: AuthRequestResetPasswordPayload
  ): Promise<AuthRequestResetPasswordResponse> {
    return RequestResetPassword(authRequestResetPasswordPayload, this._config);
  }

  ApproveResetPassword(
    authApproveResetPasswordPayload: AuthApproveResetPasswordPayload
  ): Promise<AuthApproveResetPasswordResponse> {
    return ApproveResetPassword(authApproveResetPasswordPayload, this._config);
  }

  UpdatePersonalInfo(
    personsUpdatePersonalInfoPayload: PersonsUpdatePersonalInfoPayload
  ): Promise<GenericSuccessResponse> {
    return UpdatePersonalInfo(personsUpdatePersonalInfoPayload, this._config);
  }

  GetPersonalInfo(
    personsGetPersonalInfoPayload: PersonsGetPersonalInfoPayload
  ): Promise<PersonsGetPersonalInfoResponse> {
    return GetPersonalInfo(personsGetPersonalInfoPayload, this._config);
  }

  FindByTenhouIds(
    personsFindByTenhouIdsPayload: PersonsFindByTenhouIdsPayload
  ): Promise<PersonsFindByTenhouIdsResponse> {
    return FindByTenhouIds(personsFindByTenhouIdsPayload, this._config);
  }

  FindByMajsoulAccountId(
    personsFindByMajsoulIdsPayload: PersonsFindByMajsoulIdsPayload
  ): Promise<PersonsFindByTenhouIdsResponse> {
    return FindByMajsoulAccountId(personsFindByMajsoulIdsPayload, this._config);
  }

  FindByRoninIds(
    personsFindByRoninIdsPayload: PersonsFindByRoninIdsPayload
  ): Promise<PersonsFindByTenhouIdsResponse> {
    return FindByRoninIds(personsFindByRoninIdsPayload, this._config);
  }

  FindByTitle(
    personsFindByTitlePayload: PersonsFindByTitlePayload
  ): Promise<PersonsFindByTitleResponse> {
    return FindByTitle(personsFindByTitlePayload, this._config);
  }

  GetEventAdmins(
    accessGetEventAdminsPayload: AccessGetEventAdminsPayload
  ): Promise<AccessGetEventAdminsResponse> {
    return GetEventAdmins(accessGetEventAdminsPayload, this._config);
  }

  GetEventReferees(
    accessGetEventRefereesPayload: AccessGetEventRefereesPayload
  ): Promise<AccessGetEventRefereesResponse> {
    return GetEventReferees(accessGetEventRefereesPayload, this._config);
  }

  GetMajsoulNicknames(
    personsGetMajsoulNicknamesPayload: PersonsGetMajsoulNicknamesPayload
  ): Promise<PersonsGetMajsoulNicknamesResponse> {
    return GetMajsoulNicknames(personsGetMajsoulNicknamesPayload, this._config);
  }

  GetSuperadminFlag(
    accessGetSuperadminFlagPayload: AccessGetSuperadminFlagPayload
  ): Promise<AccessGetSuperadminFlagResponse> {
    return GetSuperadminFlag(accessGetSuperadminFlagPayload, this._config);
  }

  GetOwnedEventIds(
    accessGetOwnedEventIdsPayload: AccessGetOwnedEventIdsPayload
  ): Promise<AccessGetOwnedEventIdsResponse> {
    return GetOwnedEventIds(accessGetOwnedEventIdsPayload, this._config);
  }

  AddRuleForPerson(
    accessAddRuleForPersonPayload: AccessAddRuleForPersonPayload
  ): Promise<AccessAddRuleForPersonResponse> {
    return AddRuleForPerson(accessAddRuleForPersonPayload, this._config);
  }

  DeleteRuleForPerson(
    accessDeleteRuleForPersonPayload: AccessDeleteRuleForPersonPayload
  ): Promise<GenericSuccessResponse> {
    return DeleteRuleForPerson(accessDeleteRuleForPersonPayload, this._config);
  }

  CreateAccount(
    personsCreateAccountPayload: PersonsCreateAccountPayload
  ): Promise<PersonsCreateAccountResponse> {
    return CreateAccount(personsCreateAccountPayload, this._config);
  }

  GetNotificationsSettings(
    personsGetNotificationsSettingsPayload: PersonsGetNotificationsSettingsPayload
  ): Promise<PersonsGetNotificationsSettingsResponse> {
    return GetNotificationsSettings(personsGetNotificationsSettingsPayload, this._config);
  }

  SetNotificationsSettings(
    personsSetNotificationsSettingsPayload: PersonsSetNotificationsSettingsPayload
  ): Promise<GenericSuccessResponse> {
    return SetNotificationsSettings(personsSetNotificationsSettingsPayload, this._config);
  }
}
