import * as protoscript from "protoscript";
import { JSONrequest, PBrequest } from "twirpscript";
export { MIN_SUPPORTED_VERSION_0_0_56 } from "twirpscript";
import * as protoAtoms from "./atoms.pb";
export async function GetAccountStatistics(accountStatisticsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetAccountStatistics",
    AccountStatisticsPayload.encode(accountStatisticsPayload),
    config
  );
  return AccountStatisticsResponse.decode(response);
}
export async function GetOnlineMessages(onlineMessagesPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOnlineMessages",
    OnlineMessagesPayload.encode(onlineMessagesPayload),
    config
  );
  return OnlineMessagesResponse.decode(response);
}
export async function GetOnlineUnreadCount(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOnlineUnreadCount",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return OnlineUnreadCount.decode(response);
}
export async function OpenOnlineMessage(onlineMessageRequest, config) {
  const response = await PBrequest(
    "/common.Frey/OpenOnlineMessage",
    OnlineMessageRequest.encode(onlineMessageRequest),
    config
  );
  return OnlineMessage.decode(response);
}
export async function ClaimOnlineMessage(onlineMessageRequest, config) {
  const response = await PBrequest(
    "/common.Frey/ClaimOnlineMessage",
    OnlineMessageRequest.encode(onlineMessageRequest),
    config
  );
  return OnlineMessage.decode(response);
}
export async function DeliverTournamentPrize(deliverTournamentPrizePayload, config) {
  const response = await PBrequest(
    "/common.Frey/DeliverTournamentPrize",
    DeliverTournamentPrizePayload.encode(deliverTournamentPrizePayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function SendOnlineMessage(sendOnlineMessagePayload, config) {
  const response = await PBrequest(
    "/common.Frey/SendOnlineMessage",
    SendOnlineMessagePayload.encode(sendOnlineMessagePayload),
    config
  );
  return OnlineMessage.decode(response);
}
export async function GetSentOnlineMessages(onlineMessagesPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetSentOnlineMessages",
    OnlineMessagesPayload.encode(onlineMessagesPayload),
    config
  );
  return OnlineMessagesResponse.decode(response);
}
export async function GetOnlineRatings(getOnlineRatingsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOnlineRatings",
    GetOnlineRatingsPayload.encode(getOnlineRatingsPayload),
    config
  );
  return GetOnlineRatingsResponse.decode(response);
}
export async function GetOnlineAccount(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOnlineAccount",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return OnlineAccount.decode(response);
}
export async function CompleteOnlineWelcome(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/CompleteOnlineWelcome",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function RefillOnlineCoins(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RefillOnlineCoins",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return OnlineAccount.decode(response);
}
export async function GetOnlineShop(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOnlineShop",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return OnlineShopCollection.decode(response);
}
export async function BuyOnlineShopItem(buyOnlineShopItemPayload, config) {
  const response = await PBrequest(
    "/common.Frey/BuyOnlineShopItem",
    BuyOnlineShopItemPayload.encode(buyOnlineShopItemPayload),
    config
  );
  return OnlineShopCollection.decode(response);
}
export async function BuyOnlineMagicTool(buyOnlineMagicToolPayload, config) {
  const response = await PBrequest(
    "/common.Frey/BuyOnlineMagicTool",
    BuyOnlineMagicToolPayload.encode(buyOnlineMagicToolPayload),
    config
  );
  return OnlineMagicToolResult.decode(response);
}
export async function SelectOnlineShopItems(selectOnlineShopItemsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/SelectOnlineShopItems",
    SelectOnlineShopItemsPayload.encode(selectOnlineShopItemsPayload),
    config
  );
  return OnlineShopCollection.decode(response);
}
export async function GetOnlineCharacters(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOnlineCharacters",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return OnlineCharacterCollection.decode(response);
}
export async function GetTournamentBotPlayers(onlineAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetTournamentBotPlayers",
    OnlineAccountPayload.encode(onlineAccountPayload),
    config
  );
  return TournamentBotPlayersResponse.decode(response);
}
export async function GetPlayerCharacters(getOnlineRatingsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetPlayerCharacters",
    GetOnlineRatingsPayload.encode(getOnlineRatingsPayload),
    config
  );
  return GetPlayerCharactersResponse.decode(response);
}
export async function BuyOnlineTicket(onlineTicketRequest, config) {
  const response = await PBrequest(
    "/common.Frey/BuyOnlineTicket",
    OnlineTicketRequest.encode(onlineTicketRequest),
    config
  );
  return OnlineTicketResult.decode(response);
}
export async function SpendOnlineTicket(onlineTicketRequest, config) {
  const response = await PBrequest(
    "/common.Frey/SpendOnlineTicket",
    OnlineTicketRequest.encode(onlineTicketRequest),
    config
  );
  return OnlineTicketResult.decode(response);
}
export async function DeclineOnlineCharacterChallenge(onlineCharacterChallengeRequest, config) {
  const response = await PBrequest(
    "/common.Frey/DeclineOnlineCharacterChallenge",
    OnlineCharacterChallengeRequest.encode(onlineCharacterChallengeRequest),
    config
  );
  return OnlineCharacterChallenge.decode(response);
}
export async function AcknowledgeOnlineCharacterChallenge(onlineCharacterChallengeRequest, config) {
  const response = await PBrequest(
    "/common.Frey/AcknowledgeOnlineCharacterChallenge",
    OnlineCharacterChallengeRequest.encode(onlineCharacterChallengeRequest),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function StartOnlineCharacterChallenge(startOnlineCharacterChallengePayload, config) {
  const response = await PBrequest(
    "/common.Frey/StartOnlineCharacterChallenge",
    StartOnlineCharacterChallengePayload.encode(
      startOnlineCharacterChallengePayload
    ),
    config
  );
  return OnlineCharacterChallenge.decode(response);
}
export async function FinishOnlineCharacterChallenge(finishOnlineCharacterChallengePayload, config) {
  const response = await PBrequest(
    "/common.Frey/FinishOnlineCharacterChallenge",
    FinishOnlineCharacterChallengePayload.encode(
      finishOnlineCharacterChallengePayload
    ),
    config
  );
  return OnlineCharacterChallenge.decode(response);
}
export async function SelectOnlineCharacter(selectOnlineCharacterPayload, config) {
  const response = await PBrequest(
    "/common.Frey/SelectOnlineCharacter",
    SelectOnlineCharacterPayload.encode(selectOnlineCharacterPayload),
    config
  );
  return OnlineCharacterCollection.decode(response);
}
export async function UnlockOnlineOutfit(selectOnlineCharacterPayload, config) {
  const response = await PBrequest(
    "/common.Frey/UnlockOnlineOutfit",
    SelectOnlineCharacterPayload.encode(selectOnlineCharacterPayload),
    config
  );
  return OnlineCharacterCollection.decode(response);
}
export async function ContributeOnlineOutfit(contributeOnlineOutfitPayload, config) {
  const response = await PBrequest(
    "/common.Frey/ContributeOnlineOutfit",
    ContributeOnlineOutfitPayload.encode(contributeOnlineOutfitPayload),
    config
  );
  return OnlineCharacterCollection.decode(response);
}
export async function SelectOnlineOutfit(selectOnlineOutfitPayload, config) {
  const response = await PBrequest(
    "/common.Frey/SelectOnlineOutfit",
    SelectOnlineOutfitPayload.encode(selectOnlineOutfitPayload),
    config
  );
  return OnlineCharacterCollection.decode(response);
}
export async function RecordOnlineSession(recordOnlineSessionPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RecordOnlineSession",
    RecordOnlineSessionPayload.encode(recordOnlineSessionPayload),
    config
  );
  return RecordOnlineSessionResponse.decode(response);
}
export async function ClaimGamingAccounts(gamingAccountsClaimPayload, config) {
  const response = await PBrequest(
    "/common.Frey/ClaimGamingAccounts",
    GamingAccountsClaimPayload.encode(gamingAccountsClaimPayload),
    config
  );
  return GamingAccountsClaimResponse.decode(response);
}
export async function CreditGamingAchievement(creditGamingAchievementPayload, config) {
  const response = await PBrequest(
    "/common.Frey/CreditGamingAchievement",
    CreditGamingAchievementPayload.encode(creditGamingAchievementPayload),
    config
  );
  return CreditGamingAchievementResponse.decode(response);
}
export async function RecordGamingCoins(recordOnlineSessionPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RecordGamingCoins",
    RecordOnlineSessionPayload.encode(recordOnlineSessionPayload),
    config
  );
  return RecordOnlineSessionResponse.decode(response);
}
export async function RequestRegistration(authRequestRegistrationPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RequestRegistration",
    AuthRequestRegistrationPayload.encode(authRequestRegistrationPayload),
    config
  );
  return AuthRequestRegistrationResponse.decode(response);
}
export async function ApproveRegistration(authApproveRegistrationPayload, config) {
  const response = await PBrequest(
    "/common.Frey/ApproveRegistration",
    AuthApproveRegistrationPayload.encode(authApproveRegistrationPayload),
    config
  );
  return AuthApproveRegistrationResponse.decode(response);
}
export async function Authorize(authAuthorizePayload, config) {
  const response = await PBrequest(
    "/common.Frey/Authorize",
    AuthAuthorizePayload.encode(authAuthorizePayload),
    config
  );
  return AuthAuthorizeResponse.decode(response);
}
export async function RegisterCodeAccount(codeAccountRegisterPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RegisterCodeAccount",
    CodeAccountRegisterPayload.encode(codeAccountRegisterPayload),
    config
  );
  return CodeAccountRegisterResponse.decode(response);
}
export async function AuthorizeCodePhrase(codePhraseAuthorizePayload, config) {
  const response = await PBrequest(
    "/common.Frey/AuthorizeCodePhrase",
    CodePhraseAuthorizePayload.encode(codePhraseAuthorizePayload),
    config
  );
  return AuthAuthorizeResponse.decode(response);
}
export async function RequestAccountUpgrade(authRequestRegistrationPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RequestAccountUpgrade",
    AuthRequestRegistrationPayload.encode(authRequestRegistrationPayload),
    config
  );
  return AuthRequestRegistrationResponse.decode(response);
}
export async function ApproveAccountUpgrade(authApproveRegistrationPayload, config) {
  const response = await PBrequest(
    "/common.Frey/ApproveAccountUpgrade",
    AuthApproveRegistrationPayload.encode(authApproveRegistrationPayload),
    config
  );
  return AuthApproveRegistrationResponse.decode(response);
}
export async function QuickAuthorize(authQuickAuthorizePayload, config) {
  const response = await PBrequest(
    "/common.Frey/QuickAuthorize",
    AuthQuickAuthorizePayload.encode(authQuickAuthorizePayload),
    config
  );
  return AuthQuickAuthorizeResponse.decode(response);
}
export async function Me(authMePayload, config) {
  const response = await PBrequest(
    "/common.Frey/Me",
    AuthMePayload.encode(authMePayload),
    config
  );
  return AuthMeResponse.decode(response);
}
export async function UpdateOnlineNickname(updateOnlineNicknamePayload, config) {
  const response = await PBrequest(
    "/common.Frey/UpdateOnlineNickname",
    UpdateOnlineNicknamePayload.encode(updateOnlineNicknamePayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function DepersonalizeAccount(depersonalizePayload, config) {
  const response = await PBrequest(
    "/common.Frey/DepersonalizeAccount",
    DepersonalizePayload.encode(depersonalizePayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function ChangePassword(authChangePasswordPayload, config) {
  const response = await PBrequest(
    "/common.Frey/ChangePassword",
    AuthChangePasswordPayload.encode(authChangePasswordPayload),
    config
  );
  return AuthChangePasswordResponse.decode(response);
}
export async function RequestResetPassword(authRequestResetPasswordPayload, config) {
  const response = await PBrequest(
    "/common.Frey/RequestResetPassword",
    AuthRequestResetPasswordPayload.encode(authRequestResetPasswordPayload),
    config
  );
  return AuthRequestResetPasswordResponse.decode(response);
}
export async function ApproveResetPassword(authApproveResetPasswordPayload, config) {
  const response = await PBrequest(
    "/common.Frey/ApproveResetPassword",
    AuthApproveResetPasswordPayload.encode(authApproveResetPasswordPayload),
    config
  );
  return AuthApproveResetPasswordResponse.decode(response);
}
export async function UpdatePersonalInfo(personsUpdatePersonalInfoPayload, config) {
  const response = await PBrequest(
    "/common.Frey/UpdatePersonalInfo",
    PersonsUpdatePersonalInfoPayload.encode(personsUpdatePersonalInfoPayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function GetPersonalInfo(personsGetPersonalInfoPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetPersonalInfo",
    PersonsGetPersonalInfoPayload.encode(personsGetPersonalInfoPayload),
    config
  );
  return PersonsGetPersonalInfoResponse.decode(response);
}
export async function FindByTenhouIds(personsFindByTenhouIdsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/FindByTenhouIds",
    PersonsFindByTenhouIdsPayload.encode(personsFindByTenhouIdsPayload),
    config
  );
  return PersonsFindByTenhouIdsResponse.decode(response);
}
export async function FindByRoninIds(personsFindByRoninIdsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/FindByRoninIds",
    PersonsFindByRoninIdsPayload.encode(personsFindByRoninIdsPayload),
    config
  );
  return PersonsFindByTenhouIdsResponse.decode(response);
}
export async function FindByMajsoulAccountId(personsFindByMajsoulIdsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/FindByMajsoulAccountId",
    PersonsFindByMajsoulIdsPayload.encode(personsFindByMajsoulIdsPayload),
    config
  );
  return PersonsFindByTenhouIdsResponse.decode(response);
}
export async function FindByTitle(personsFindByTitlePayload, config) {
  const response = await PBrequest(
    "/common.Frey/FindByTitle",
    PersonsFindByTitlePayload.encode(personsFindByTitlePayload),
    config
  );
  return PersonsFindByTitleResponse.decode(response);
}
export async function GetEventAdmins(accessGetEventAdminsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetEventAdmins",
    AccessGetEventAdminsPayload.encode(accessGetEventAdminsPayload),
    config
  );
  return AccessGetEventAdminsResponse.decode(response);
}
export async function GetEventReferees(accessGetEventRefereesPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetEventReferees",
    AccessGetEventRefereesPayload.encode(accessGetEventRefereesPayload),
    config
  );
  return AccessGetEventRefereesResponse.decode(response);
}
export async function GetMajsoulNicknames(personsGetMajsoulNicknamesPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetMajsoulNicknames",
    PersonsGetMajsoulNicknamesPayload.encode(personsGetMajsoulNicknamesPayload),
    config
  );
  return PersonsGetMajsoulNicknamesResponse.decode(response);
}
export async function GetSuperadminFlag(accessGetSuperadminFlagPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetSuperadminFlag",
    AccessGetSuperadminFlagPayload.encode(accessGetSuperadminFlagPayload),
    config
  );
  return AccessGetSuperadminFlagResponse.decode(response);
}
export async function GetOwnedEventIds(accessGetOwnedEventIdsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetOwnedEventIds",
    AccessGetOwnedEventIdsPayload.encode(accessGetOwnedEventIdsPayload),
    config
  );
  return AccessGetOwnedEventIdsResponse.decode(response);
}
export async function AddRuleForPerson(accessAddRuleForPersonPayload, config) {
  const response = await PBrequest(
    "/common.Frey/AddRuleForPerson",
    AccessAddRuleForPersonPayload.encode(accessAddRuleForPersonPayload),
    config
  );
  return AccessAddRuleForPersonResponse.decode(response);
}
export async function DeleteRuleForPerson(accessDeleteRuleForPersonPayload, config) {
  const response = await PBrequest(
    "/common.Frey/DeleteRuleForPerson",
    AccessDeleteRuleForPersonPayload.encode(accessDeleteRuleForPersonPayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function CreateAccount(personsCreateAccountPayload, config) {
  const response = await PBrequest(
    "/common.Frey/CreateAccount",
    PersonsCreateAccountPayload.encode(personsCreateAccountPayload),
    config
  );
  return PersonsCreateAccountResponse.decode(response);
}
export async function GetNotificationsSettings(personsGetNotificationsSettingsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/GetNotificationsSettings",
    PersonsGetNotificationsSettingsPayload.encode(
      personsGetNotificationsSettingsPayload
    ),
    config
  );
  return PersonsGetNotificationsSettingsResponse.decode(response);
}
export async function SetNotificationsSettings(personsSetNotificationsSettingsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/SetNotificationsSettings",
    PersonsSetNotificationsSettingsPayload.encode(
      personsSetNotificationsSettingsPayload
    ),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function E2eCreateAccounts(e2eCreateAccountsPayload, config) {
  const response = await PBrequest(
    "/common.Frey/E2eCreateAccounts",
    E2eCreateAccountsPayload.encode(e2eCreateAccountsPayload),
    config
  );
  return E2eCreateAccountsResponse.decode(response);
}
export async function E2eRegisterPlayers(e2eEventPlayersPayload, config) {
  const response = await PBrequest(
    "/common.Frey/E2eRegisterPlayers",
    E2eEventPlayersPayload.encode(e2eEventPlayersPayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function E2eUnregisterPlayers(e2eEventPlayersPayload, config) {
  const response = await PBrequest(
    "/common.Frey/E2eUnregisterPlayers",
    E2eEventPlayersPayload.encode(e2eEventPlayersPayload),
    config
  );
  return protoAtoms.GenericSuccessResponse.decode(response);
}
export async function GetAccountStatisticsJSON(accountStatisticsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetAccountStatistics",
    AccountStatisticsPayloadJSON.encode(accountStatisticsPayload),
    config
  );
  return AccountStatisticsResponseJSON.decode(response);
}
export async function GetOnlineMessagesJSON(onlineMessagesPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOnlineMessages",
    OnlineMessagesPayloadJSON.encode(onlineMessagesPayload),
    config
  );
  return OnlineMessagesResponseJSON.decode(response);
}
export async function GetOnlineUnreadCountJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOnlineUnreadCount",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return OnlineUnreadCountJSON.decode(response);
}
export async function OpenOnlineMessageJSON(onlineMessageRequest, config) {
  const response = await JSONrequest(
    "/common.Frey/OpenOnlineMessage",
    OnlineMessageRequestJSON.encode(onlineMessageRequest),
    config
  );
  return OnlineMessageJSON.decode(response);
}
export async function ClaimOnlineMessageJSON(onlineMessageRequest, config) {
  const response = await JSONrequest(
    "/common.Frey/ClaimOnlineMessage",
    OnlineMessageRequestJSON.encode(onlineMessageRequest),
    config
  );
  return OnlineMessageJSON.decode(response);
}
export async function DeliverTournamentPrizeJSON(deliverTournamentPrizePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/DeliverTournamentPrize",
    DeliverTournamentPrizePayloadJSON.encode(deliverTournamentPrizePayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function SendOnlineMessageJSON(sendOnlineMessagePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/SendOnlineMessage",
    SendOnlineMessagePayloadJSON.encode(sendOnlineMessagePayload),
    config
  );
  return OnlineMessageJSON.decode(response);
}
export async function GetSentOnlineMessagesJSON(onlineMessagesPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetSentOnlineMessages",
    OnlineMessagesPayloadJSON.encode(onlineMessagesPayload),
    config
  );
  return OnlineMessagesResponseJSON.decode(response);
}
export async function GetOnlineRatingsJSON(getOnlineRatingsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOnlineRatings",
    GetOnlineRatingsPayloadJSON.encode(getOnlineRatingsPayload),
    config
  );
  return GetOnlineRatingsResponseJSON.decode(response);
}
export async function GetOnlineAccountJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOnlineAccount",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return OnlineAccountJSON.decode(response);
}
export async function CompleteOnlineWelcomeJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/CompleteOnlineWelcome",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function RefillOnlineCoinsJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RefillOnlineCoins",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return OnlineAccountJSON.decode(response);
}
export async function GetOnlineShopJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOnlineShop",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return OnlineShopCollectionJSON.decode(response);
}
export async function BuyOnlineShopItemJSON(buyOnlineShopItemPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/BuyOnlineShopItem",
    BuyOnlineShopItemPayloadJSON.encode(buyOnlineShopItemPayload),
    config
  );
  return OnlineShopCollectionJSON.decode(response);
}
export async function BuyOnlineMagicToolJSON(buyOnlineMagicToolPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/BuyOnlineMagicTool",
    BuyOnlineMagicToolPayloadJSON.encode(buyOnlineMagicToolPayload),
    config
  );
  return OnlineMagicToolResultJSON.decode(response);
}
export async function SelectOnlineShopItemsJSON(selectOnlineShopItemsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/SelectOnlineShopItems",
    SelectOnlineShopItemsPayloadJSON.encode(selectOnlineShopItemsPayload),
    config
  );
  return OnlineShopCollectionJSON.decode(response);
}
export async function GetOnlineCharactersJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOnlineCharacters",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return OnlineCharacterCollectionJSON.decode(response);
}
export async function GetTournamentBotPlayersJSON(onlineAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetTournamentBotPlayers",
    OnlineAccountPayloadJSON.encode(onlineAccountPayload),
    config
  );
  return TournamentBotPlayersResponseJSON.decode(response);
}
export async function GetPlayerCharactersJSON(getOnlineRatingsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetPlayerCharacters",
    GetOnlineRatingsPayloadJSON.encode(getOnlineRatingsPayload),
    config
  );
  return GetPlayerCharactersResponseJSON.decode(response);
}
export async function BuyOnlineTicketJSON(onlineTicketRequest, config) {
  const response = await JSONrequest(
    "/common.Frey/BuyOnlineTicket",
    OnlineTicketRequestJSON.encode(onlineTicketRequest),
    config
  );
  return OnlineTicketResultJSON.decode(response);
}
export async function SpendOnlineTicketJSON(onlineTicketRequest, config) {
  const response = await JSONrequest(
    "/common.Frey/SpendOnlineTicket",
    OnlineTicketRequestJSON.encode(onlineTicketRequest),
    config
  );
  return OnlineTicketResultJSON.decode(response);
}
export async function DeclineOnlineCharacterChallengeJSON(onlineCharacterChallengeRequest, config) {
  const response = await JSONrequest(
    "/common.Frey/DeclineOnlineCharacterChallenge",
    OnlineCharacterChallengeRequestJSON.encode(onlineCharacterChallengeRequest),
    config
  );
  return OnlineCharacterChallengeJSON.decode(response);
}
export async function AcknowledgeOnlineCharacterChallengeJSON(onlineCharacterChallengeRequest, config) {
  const response = await JSONrequest(
    "/common.Frey/AcknowledgeOnlineCharacterChallenge",
    OnlineCharacterChallengeRequestJSON.encode(onlineCharacterChallengeRequest),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function StartOnlineCharacterChallengeJSON(startOnlineCharacterChallengePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/StartOnlineCharacterChallenge",
    StartOnlineCharacterChallengePayloadJSON.encode(
      startOnlineCharacterChallengePayload
    ),
    config
  );
  return OnlineCharacterChallengeJSON.decode(response);
}
export async function FinishOnlineCharacterChallengeJSON(finishOnlineCharacterChallengePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/FinishOnlineCharacterChallenge",
    FinishOnlineCharacterChallengePayloadJSON.encode(
      finishOnlineCharacterChallengePayload
    ),
    config
  );
  return OnlineCharacterChallengeJSON.decode(response);
}
export async function SelectOnlineCharacterJSON(selectOnlineCharacterPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/SelectOnlineCharacter",
    SelectOnlineCharacterPayloadJSON.encode(selectOnlineCharacterPayload),
    config
  );
  return OnlineCharacterCollectionJSON.decode(response);
}
export async function UnlockOnlineOutfitJSON(selectOnlineCharacterPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/UnlockOnlineOutfit",
    SelectOnlineCharacterPayloadJSON.encode(selectOnlineCharacterPayload),
    config
  );
  return OnlineCharacterCollectionJSON.decode(response);
}
export async function ContributeOnlineOutfitJSON(contributeOnlineOutfitPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/ContributeOnlineOutfit",
    ContributeOnlineOutfitPayloadJSON.encode(contributeOnlineOutfitPayload),
    config
  );
  return OnlineCharacterCollectionJSON.decode(response);
}
export async function SelectOnlineOutfitJSON(selectOnlineOutfitPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/SelectOnlineOutfit",
    SelectOnlineOutfitPayloadJSON.encode(selectOnlineOutfitPayload),
    config
  );
  return OnlineCharacterCollectionJSON.decode(response);
}
export async function RecordOnlineSessionJSON(recordOnlineSessionPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RecordOnlineSession",
    RecordOnlineSessionPayloadJSON.encode(recordOnlineSessionPayload),
    config
  );
  return RecordOnlineSessionResponseJSON.decode(response);
}
export async function ClaimGamingAccountsJSON(gamingAccountsClaimPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/ClaimGamingAccounts",
    GamingAccountsClaimPayloadJSON.encode(gamingAccountsClaimPayload),
    config
  );
  return GamingAccountsClaimResponseJSON.decode(response);
}
export async function CreditGamingAchievementJSON(creditGamingAchievementPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/CreditGamingAchievement",
    CreditGamingAchievementPayloadJSON.encode(creditGamingAchievementPayload),
    config
  );
  return CreditGamingAchievementResponseJSON.decode(response);
}
export async function RecordGamingCoinsJSON(recordOnlineSessionPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RecordGamingCoins",
    RecordOnlineSessionPayloadJSON.encode(recordOnlineSessionPayload),
    config
  );
  return RecordOnlineSessionResponseJSON.decode(response);
}
export async function RequestRegistrationJSON(authRequestRegistrationPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RequestRegistration",
    AuthRequestRegistrationPayloadJSON.encode(authRequestRegistrationPayload),
    config
  );
  return AuthRequestRegistrationResponseJSON.decode(response);
}
export async function ApproveRegistrationJSON(authApproveRegistrationPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/ApproveRegistration",
    AuthApproveRegistrationPayloadJSON.encode(authApproveRegistrationPayload),
    config
  );
  return AuthApproveRegistrationResponseJSON.decode(response);
}
export async function AuthorizeJSON(authAuthorizePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/Authorize",
    AuthAuthorizePayloadJSON.encode(authAuthorizePayload),
    config
  );
  return AuthAuthorizeResponseJSON.decode(response);
}
export async function RegisterCodeAccountJSON(codeAccountRegisterPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RegisterCodeAccount",
    CodeAccountRegisterPayloadJSON.encode(codeAccountRegisterPayload),
    config
  );
  return CodeAccountRegisterResponseJSON.decode(response);
}
export async function AuthorizeCodePhraseJSON(codePhraseAuthorizePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/AuthorizeCodePhrase",
    CodePhraseAuthorizePayloadJSON.encode(codePhraseAuthorizePayload),
    config
  );
  return AuthAuthorizeResponseJSON.decode(response);
}
export async function RequestAccountUpgradeJSON(authRequestRegistrationPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RequestAccountUpgrade",
    AuthRequestRegistrationPayloadJSON.encode(authRequestRegistrationPayload),
    config
  );
  return AuthRequestRegistrationResponseJSON.decode(response);
}
export async function ApproveAccountUpgradeJSON(authApproveRegistrationPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/ApproveAccountUpgrade",
    AuthApproveRegistrationPayloadJSON.encode(authApproveRegistrationPayload),
    config
  );
  return AuthApproveRegistrationResponseJSON.decode(response);
}
export async function QuickAuthorizeJSON(authQuickAuthorizePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/QuickAuthorize",
    AuthQuickAuthorizePayloadJSON.encode(authQuickAuthorizePayload),
    config
  );
  return AuthQuickAuthorizeResponseJSON.decode(response);
}
export async function MeJSON(authMePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/Me",
    AuthMePayloadJSON.encode(authMePayload),
    config
  );
  return AuthMeResponseJSON.decode(response);
}
export async function UpdateOnlineNicknameJSON(updateOnlineNicknamePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/UpdateOnlineNickname",
    UpdateOnlineNicknamePayloadJSON.encode(updateOnlineNicknamePayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function DepersonalizeAccountJSON(depersonalizePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/DepersonalizeAccount",
    DepersonalizePayloadJSON.encode(depersonalizePayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function ChangePasswordJSON(authChangePasswordPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/ChangePassword",
    AuthChangePasswordPayloadJSON.encode(authChangePasswordPayload),
    config
  );
  return AuthChangePasswordResponseJSON.decode(response);
}
export async function RequestResetPasswordJSON(authRequestResetPasswordPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/RequestResetPassword",
    AuthRequestResetPasswordPayloadJSON.encode(authRequestResetPasswordPayload),
    config
  );
  return AuthRequestResetPasswordResponseJSON.decode(response);
}
export async function ApproveResetPasswordJSON(authApproveResetPasswordPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/ApproveResetPassword",
    AuthApproveResetPasswordPayloadJSON.encode(authApproveResetPasswordPayload),
    config
  );
  return AuthApproveResetPasswordResponseJSON.decode(response);
}
export async function UpdatePersonalInfoJSON(personsUpdatePersonalInfoPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/UpdatePersonalInfo",
    PersonsUpdatePersonalInfoPayloadJSON.encode(
      personsUpdatePersonalInfoPayload
    ),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function GetPersonalInfoJSON(personsGetPersonalInfoPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetPersonalInfo",
    PersonsGetPersonalInfoPayloadJSON.encode(personsGetPersonalInfoPayload),
    config
  );
  return PersonsGetPersonalInfoResponseJSON.decode(response);
}
export async function FindByTenhouIdsJSON(personsFindByTenhouIdsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/FindByTenhouIds",
    PersonsFindByTenhouIdsPayloadJSON.encode(personsFindByTenhouIdsPayload),
    config
  );
  return PersonsFindByTenhouIdsResponseJSON.decode(response);
}
export async function FindByRoninIdsJSON(personsFindByRoninIdsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/FindByRoninIds",
    PersonsFindByRoninIdsPayloadJSON.encode(personsFindByRoninIdsPayload),
    config
  );
  return PersonsFindByTenhouIdsResponseJSON.decode(response);
}
export async function FindByMajsoulAccountIdJSON(personsFindByMajsoulIdsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/FindByMajsoulAccountId",
    PersonsFindByMajsoulIdsPayloadJSON.encode(personsFindByMajsoulIdsPayload),
    config
  );
  return PersonsFindByTenhouIdsResponseJSON.decode(response);
}
export async function FindByTitleJSON(personsFindByTitlePayload, config) {
  const response = await JSONrequest(
    "/common.Frey/FindByTitle",
    PersonsFindByTitlePayloadJSON.encode(personsFindByTitlePayload),
    config
  );
  return PersonsFindByTitleResponseJSON.decode(response);
}
export async function GetEventAdminsJSON(accessGetEventAdminsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetEventAdmins",
    AccessGetEventAdminsPayloadJSON.encode(accessGetEventAdminsPayload),
    config
  );
  return AccessGetEventAdminsResponseJSON.decode(response);
}
export async function GetEventRefereesJSON(accessGetEventRefereesPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetEventReferees",
    AccessGetEventRefereesPayloadJSON.encode(accessGetEventRefereesPayload),
    config
  );
  return AccessGetEventRefereesResponseJSON.decode(response);
}
export async function GetMajsoulNicknamesJSON(personsGetMajsoulNicknamesPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetMajsoulNicknames",
    PersonsGetMajsoulNicknamesPayloadJSON.encode(
      personsGetMajsoulNicknamesPayload
    ),
    config
  );
  return PersonsGetMajsoulNicknamesResponseJSON.decode(response);
}
export async function GetSuperadminFlagJSON(accessGetSuperadminFlagPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetSuperadminFlag",
    AccessGetSuperadminFlagPayloadJSON.encode(accessGetSuperadminFlagPayload),
    config
  );
  return AccessGetSuperadminFlagResponseJSON.decode(response);
}
export async function GetOwnedEventIdsJSON(accessGetOwnedEventIdsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetOwnedEventIds",
    AccessGetOwnedEventIdsPayloadJSON.encode(accessGetOwnedEventIdsPayload),
    config
  );
  return AccessGetOwnedEventIdsResponseJSON.decode(response);
}
export async function AddRuleForPersonJSON(accessAddRuleForPersonPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/AddRuleForPerson",
    AccessAddRuleForPersonPayloadJSON.encode(accessAddRuleForPersonPayload),
    config
  );
  return AccessAddRuleForPersonResponseJSON.decode(response);
}
export async function DeleteRuleForPersonJSON(accessDeleteRuleForPersonPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/DeleteRuleForPerson",
    AccessDeleteRuleForPersonPayloadJSON.encode(
      accessDeleteRuleForPersonPayload
    ),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function CreateAccountJSON(personsCreateAccountPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/CreateAccount",
    PersonsCreateAccountPayloadJSON.encode(personsCreateAccountPayload),
    config
  );
  return PersonsCreateAccountResponseJSON.decode(response);
}
export async function GetNotificationsSettingsJSON(personsGetNotificationsSettingsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/GetNotificationsSettings",
    PersonsGetNotificationsSettingsPayloadJSON.encode(
      personsGetNotificationsSettingsPayload
    ),
    config
  );
  return PersonsGetNotificationsSettingsResponseJSON.decode(response);
}
export async function SetNotificationsSettingsJSON(personsSetNotificationsSettingsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/SetNotificationsSettings",
    PersonsSetNotificationsSettingsPayloadJSON.encode(
      personsSetNotificationsSettingsPayload
    ),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function E2eCreateAccountsJSON(e2eCreateAccountsPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/E2eCreateAccounts",
    E2eCreateAccountsPayloadJSON.encode(e2eCreateAccountsPayload),
    config
  );
  return E2eCreateAccountsResponseJSON.decode(response);
}
export async function E2eRegisterPlayersJSON(e2eEventPlayersPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/E2eRegisterPlayers",
    E2eEventPlayersPayloadJSON.encode(e2eEventPlayersPayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export async function E2eUnregisterPlayersJSON(e2eEventPlayersPayload, config) {
  const response = await JSONrequest(
    "/common.Frey/E2eUnregisterPlayers",
    E2eEventPlayersPayloadJSON.encode(e2eEventPlayersPayload),
    config
  );
  return protoAtoms.GenericSuccessResponseJSON.decode(response);
}
export function createFrey(service) {
  return {
    name: "common.Frey",
    methods: {
      GetAccountStatistics: {
        name: "GetAccountStatistics",
        handler: service.GetAccountStatistics,
        input: {
          protobuf: AccountStatisticsPayload,
          json: AccountStatisticsPayloadJSON
        },
        output: {
          protobuf: AccountStatisticsResponse,
          json: AccountStatisticsResponseJSON
        }
      },
      GetOnlineMessages: {
        name: "GetOnlineMessages",
        handler: service.GetOnlineMessages,
        input: {
          protobuf: OnlineMessagesPayload,
          json: OnlineMessagesPayloadJSON
        },
        output: {
          protobuf: OnlineMessagesResponse,
          json: OnlineMessagesResponseJSON
        }
      },
      GetOnlineUnreadCount: {
        name: "GetOnlineUnreadCount",
        handler: service.GetOnlineUnreadCount,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: { protobuf: OnlineUnreadCount, json: OnlineUnreadCountJSON }
      },
      OpenOnlineMessage: {
        name: "OpenOnlineMessage",
        handler: service.OpenOnlineMessage,
        input: {
          protobuf: OnlineMessageRequest,
          json: OnlineMessageRequestJSON
        },
        output: { protobuf: OnlineMessage, json: OnlineMessageJSON }
      },
      ClaimOnlineMessage: {
        name: "ClaimOnlineMessage",
        handler: service.ClaimOnlineMessage,
        input: {
          protobuf: OnlineMessageRequest,
          json: OnlineMessageRequestJSON
        },
        output: { protobuf: OnlineMessage, json: OnlineMessageJSON }
      },
      DeliverTournamentPrize: {
        name: "DeliverTournamentPrize",
        handler: service.DeliverTournamentPrize,
        input: {
          protobuf: DeliverTournamentPrizePayload,
          json: DeliverTournamentPrizePayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      SendOnlineMessage: {
        name: "SendOnlineMessage",
        handler: service.SendOnlineMessage,
        input: {
          protobuf: SendOnlineMessagePayload,
          json: SendOnlineMessagePayloadJSON
        },
        output: { protobuf: OnlineMessage, json: OnlineMessageJSON }
      },
      GetSentOnlineMessages: {
        name: "GetSentOnlineMessages",
        handler: service.GetSentOnlineMessages,
        input: {
          protobuf: OnlineMessagesPayload,
          json: OnlineMessagesPayloadJSON
        },
        output: {
          protobuf: OnlineMessagesResponse,
          json: OnlineMessagesResponseJSON
        }
      },
      GetOnlineRatings: {
        name: "GetOnlineRatings",
        handler: service.GetOnlineRatings,
        input: {
          protobuf: GetOnlineRatingsPayload,
          json: GetOnlineRatingsPayloadJSON
        },
        output: {
          protobuf: GetOnlineRatingsResponse,
          json: GetOnlineRatingsResponseJSON
        }
      },
      GetOnlineAccount: {
        name: "GetOnlineAccount",
        handler: service.GetOnlineAccount,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: { protobuf: OnlineAccount, json: OnlineAccountJSON }
      },
      CompleteOnlineWelcome: {
        name: "CompleteOnlineWelcome",
        handler: service.CompleteOnlineWelcome,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      RefillOnlineCoins: {
        name: "RefillOnlineCoins",
        handler: service.RefillOnlineCoins,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: { protobuf: OnlineAccount, json: OnlineAccountJSON }
      },
      GetOnlineShop: {
        name: "GetOnlineShop",
        handler: service.GetOnlineShop,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: {
          protobuf: OnlineShopCollection,
          json: OnlineShopCollectionJSON
        }
      },
      BuyOnlineShopItem: {
        name: "BuyOnlineShopItem",
        handler: service.BuyOnlineShopItem,
        input: {
          protobuf: BuyOnlineShopItemPayload,
          json: BuyOnlineShopItemPayloadJSON
        },
        output: {
          protobuf: OnlineShopCollection,
          json: OnlineShopCollectionJSON
        }
      },
      BuyOnlineMagicTool: {
        name: "BuyOnlineMagicTool",
        handler: service.BuyOnlineMagicTool,
        input: {
          protobuf: BuyOnlineMagicToolPayload,
          json: BuyOnlineMagicToolPayloadJSON
        },
        output: {
          protobuf: OnlineMagicToolResult,
          json: OnlineMagicToolResultJSON
        }
      },
      SelectOnlineShopItems: {
        name: "SelectOnlineShopItems",
        handler: service.SelectOnlineShopItems,
        input: {
          protobuf: SelectOnlineShopItemsPayload,
          json: SelectOnlineShopItemsPayloadJSON
        },
        output: {
          protobuf: OnlineShopCollection,
          json: OnlineShopCollectionJSON
        }
      },
      GetOnlineCharacters: {
        name: "GetOnlineCharacters",
        handler: service.GetOnlineCharacters,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: {
          protobuf: OnlineCharacterCollection,
          json: OnlineCharacterCollectionJSON
        }
      },
      GetTournamentBotPlayers: {
        name: "GetTournamentBotPlayers",
        handler: service.GetTournamentBotPlayers,
        input: {
          protobuf: OnlineAccountPayload,
          json: OnlineAccountPayloadJSON
        },
        output: {
          protobuf: TournamentBotPlayersResponse,
          json: TournamentBotPlayersResponseJSON
        }
      },
      GetPlayerCharacters: {
        name: "GetPlayerCharacters",
        handler: service.GetPlayerCharacters,
        input: {
          protobuf: GetOnlineRatingsPayload,
          json: GetOnlineRatingsPayloadJSON
        },
        output: {
          protobuf: GetPlayerCharactersResponse,
          json: GetPlayerCharactersResponseJSON
        }
      },
      BuyOnlineTicket: {
        name: "BuyOnlineTicket",
        handler: service.BuyOnlineTicket,
        input: { protobuf: OnlineTicketRequest, json: OnlineTicketRequestJSON },
        output: { protobuf: OnlineTicketResult, json: OnlineTicketResultJSON }
      },
      SpendOnlineTicket: {
        name: "SpendOnlineTicket",
        handler: service.SpendOnlineTicket,
        input: { protobuf: OnlineTicketRequest, json: OnlineTicketRequestJSON },
        output: { protobuf: OnlineTicketResult, json: OnlineTicketResultJSON }
      },
      DeclineOnlineCharacterChallenge: {
        name: "DeclineOnlineCharacterChallenge",
        handler: service.DeclineOnlineCharacterChallenge,
        input: {
          protobuf: OnlineCharacterChallengeRequest,
          json: OnlineCharacterChallengeRequestJSON
        },
        output: {
          protobuf: OnlineCharacterChallenge,
          json: OnlineCharacterChallengeJSON
        }
      },
      AcknowledgeOnlineCharacterChallenge: {
        name: "AcknowledgeOnlineCharacterChallenge",
        handler: service.AcknowledgeOnlineCharacterChallenge,
        input: {
          protobuf: OnlineCharacterChallengeRequest,
          json: OnlineCharacterChallengeRequestJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      StartOnlineCharacterChallenge: {
        name: "StartOnlineCharacterChallenge",
        handler: service.StartOnlineCharacterChallenge,
        input: {
          protobuf: StartOnlineCharacterChallengePayload,
          json: StartOnlineCharacterChallengePayloadJSON
        },
        output: {
          protobuf: OnlineCharacterChallenge,
          json: OnlineCharacterChallengeJSON
        }
      },
      FinishOnlineCharacterChallenge: {
        name: "FinishOnlineCharacterChallenge",
        handler: service.FinishOnlineCharacterChallenge,
        input: {
          protobuf: FinishOnlineCharacterChallengePayload,
          json: FinishOnlineCharacterChallengePayloadJSON
        },
        output: {
          protobuf: OnlineCharacterChallenge,
          json: OnlineCharacterChallengeJSON
        }
      },
      SelectOnlineCharacter: {
        name: "SelectOnlineCharacter",
        handler: service.SelectOnlineCharacter,
        input: {
          protobuf: SelectOnlineCharacterPayload,
          json: SelectOnlineCharacterPayloadJSON
        },
        output: {
          protobuf: OnlineCharacterCollection,
          json: OnlineCharacterCollectionJSON
        }
      },
      UnlockOnlineOutfit: {
        name: "UnlockOnlineOutfit",
        handler: service.UnlockOnlineOutfit,
        input: {
          protobuf: SelectOnlineCharacterPayload,
          json: SelectOnlineCharacterPayloadJSON
        },
        output: {
          protobuf: OnlineCharacterCollection,
          json: OnlineCharacterCollectionJSON
        }
      },
      ContributeOnlineOutfit: {
        name: "ContributeOnlineOutfit",
        handler: service.ContributeOnlineOutfit,
        input: {
          protobuf: ContributeOnlineOutfitPayload,
          json: ContributeOnlineOutfitPayloadJSON
        },
        output: {
          protobuf: OnlineCharacterCollection,
          json: OnlineCharacterCollectionJSON
        }
      },
      SelectOnlineOutfit: {
        name: "SelectOnlineOutfit",
        handler: service.SelectOnlineOutfit,
        input: {
          protobuf: SelectOnlineOutfitPayload,
          json: SelectOnlineOutfitPayloadJSON
        },
        output: {
          protobuf: OnlineCharacterCollection,
          json: OnlineCharacterCollectionJSON
        }
      },
      RecordOnlineSession: {
        name: "RecordOnlineSession",
        handler: service.RecordOnlineSession,
        input: {
          protobuf: RecordOnlineSessionPayload,
          json: RecordOnlineSessionPayloadJSON
        },
        output: {
          protobuf: RecordOnlineSessionResponse,
          json: RecordOnlineSessionResponseJSON
        }
      },
      ClaimGamingAccounts: {
        name: "ClaimGamingAccounts",
        handler: service.ClaimGamingAccounts,
        input: {
          protobuf: GamingAccountsClaimPayload,
          json: GamingAccountsClaimPayloadJSON
        },
        output: {
          protobuf: GamingAccountsClaimResponse,
          json: GamingAccountsClaimResponseJSON
        }
      },
      CreditGamingAchievement: {
        name: "CreditGamingAchievement",
        handler: service.CreditGamingAchievement,
        input: {
          protobuf: CreditGamingAchievementPayload,
          json: CreditGamingAchievementPayloadJSON
        },
        output: {
          protobuf: CreditGamingAchievementResponse,
          json: CreditGamingAchievementResponseJSON
        }
      },
      RecordGamingCoins: {
        name: "RecordGamingCoins",
        handler: service.RecordGamingCoins,
        input: {
          protobuf: RecordOnlineSessionPayload,
          json: RecordOnlineSessionPayloadJSON
        },
        output: {
          protobuf: RecordOnlineSessionResponse,
          json: RecordOnlineSessionResponseJSON
        }
      },
      RequestRegistration: {
        name: "RequestRegistration",
        handler: service.RequestRegistration,
        input: {
          protobuf: AuthRequestRegistrationPayload,
          json: AuthRequestRegistrationPayloadJSON
        },
        output: {
          protobuf: AuthRequestRegistrationResponse,
          json: AuthRequestRegistrationResponseJSON
        }
      },
      ApproveRegistration: {
        name: "ApproveRegistration",
        handler: service.ApproveRegistration,
        input: {
          protobuf: AuthApproveRegistrationPayload,
          json: AuthApproveRegistrationPayloadJSON
        },
        output: {
          protobuf: AuthApproveRegistrationResponse,
          json: AuthApproveRegistrationResponseJSON
        }
      },
      Authorize: {
        name: "Authorize",
        handler: service.Authorize,
        input: {
          protobuf: AuthAuthorizePayload,
          json: AuthAuthorizePayloadJSON
        },
        output: {
          protobuf: AuthAuthorizeResponse,
          json: AuthAuthorizeResponseJSON
        }
      },
      RegisterCodeAccount: {
        name: "RegisterCodeAccount",
        handler: service.RegisterCodeAccount,
        input: {
          protobuf: CodeAccountRegisterPayload,
          json: CodeAccountRegisterPayloadJSON
        },
        output: {
          protobuf: CodeAccountRegisterResponse,
          json: CodeAccountRegisterResponseJSON
        }
      },
      AuthorizeCodePhrase: {
        name: "AuthorizeCodePhrase",
        handler: service.AuthorizeCodePhrase,
        input: {
          protobuf: CodePhraseAuthorizePayload,
          json: CodePhraseAuthorizePayloadJSON
        },
        output: {
          protobuf: AuthAuthorizeResponse,
          json: AuthAuthorizeResponseJSON
        }
      },
      RequestAccountUpgrade: {
        name: "RequestAccountUpgrade",
        handler: service.RequestAccountUpgrade,
        input: {
          protobuf: AuthRequestRegistrationPayload,
          json: AuthRequestRegistrationPayloadJSON
        },
        output: {
          protobuf: AuthRequestRegistrationResponse,
          json: AuthRequestRegistrationResponseJSON
        }
      },
      ApproveAccountUpgrade: {
        name: "ApproveAccountUpgrade",
        handler: service.ApproveAccountUpgrade,
        input: {
          protobuf: AuthApproveRegistrationPayload,
          json: AuthApproveRegistrationPayloadJSON
        },
        output: {
          protobuf: AuthApproveRegistrationResponse,
          json: AuthApproveRegistrationResponseJSON
        }
      },
      QuickAuthorize: {
        name: "QuickAuthorize",
        handler: service.QuickAuthorize,
        input: {
          protobuf: AuthQuickAuthorizePayload,
          json: AuthQuickAuthorizePayloadJSON
        },
        output: {
          protobuf: AuthQuickAuthorizeResponse,
          json: AuthQuickAuthorizeResponseJSON
        }
      },
      Me: {
        name: "Me",
        handler: service.Me,
        input: { protobuf: AuthMePayload, json: AuthMePayloadJSON },
        output: { protobuf: AuthMeResponse, json: AuthMeResponseJSON }
      },
      UpdateOnlineNickname: {
        name: "UpdateOnlineNickname",
        handler: service.UpdateOnlineNickname,
        input: {
          protobuf: UpdateOnlineNicknamePayload,
          json: UpdateOnlineNicknamePayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      DepersonalizeAccount: {
        name: "DepersonalizeAccount",
        handler: service.DepersonalizeAccount,
        input: {
          protobuf: DepersonalizePayload,
          json: DepersonalizePayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      ChangePassword: {
        name: "ChangePassword",
        handler: service.ChangePassword,
        input: {
          protobuf: AuthChangePasswordPayload,
          json: AuthChangePasswordPayloadJSON
        },
        output: {
          protobuf: AuthChangePasswordResponse,
          json: AuthChangePasswordResponseJSON
        }
      },
      RequestResetPassword: {
        name: "RequestResetPassword",
        handler: service.RequestResetPassword,
        input: {
          protobuf: AuthRequestResetPasswordPayload,
          json: AuthRequestResetPasswordPayloadJSON
        },
        output: {
          protobuf: AuthRequestResetPasswordResponse,
          json: AuthRequestResetPasswordResponseJSON
        }
      },
      ApproveResetPassword: {
        name: "ApproveResetPassword",
        handler: service.ApproveResetPassword,
        input: {
          protobuf: AuthApproveResetPasswordPayload,
          json: AuthApproveResetPasswordPayloadJSON
        },
        output: {
          protobuf: AuthApproveResetPasswordResponse,
          json: AuthApproveResetPasswordResponseJSON
        }
      },
      UpdatePersonalInfo: {
        name: "UpdatePersonalInfo",
        handler: service.UpdatePersonalInfo,
        input: {
          protobuf: PersonsUpdatePersonalInfoPayload,
          json: PersonsUpdatePersonalInfoPayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      GetPersonalInfo: {
        name: "GetPersonalInfo",
        handler: service.GetPersonalInfo,
        input: {
          protobuf: PersonsGetPersonalInfoPayload,
          json: PersonsGetPersonalInfoPayloadJSON
        },
        output: {
          protobuf: PersonsGetPersonalInfoResponse,
          json: PersonsGetPersonalInfoResponseJSON
        }
      },
      FindByTenhouIds: {
        name: "FindByTenhouIds",
        handler: service.FindByTenhouIds,
        input: {
          protobuf: PersonsFindByTenhouIdsPayload,
          json: PersonsFindByTenhouIdsPayloadJSON
        },
        output: {
          protobuf: PersonsFindByTenhouIdsResponse,
          json: PersonsFindByTenhouIdsResponseJSON
        }
      },
      FindByRoninIds: {
        name: "FindByRoninIds",
        handler: service.FindByRoninIds,
        input: {
          protobuf: PersonsFindByRoninIdsPayload,
          json: PersonsFindByRoninIdsPayloadJSON
        },
        output: {
          protobuf: PersonsFindByTenhouIdsResponse,
          json: PersonsFindByTenhouIdsResponseJSON
        }
      },
      FindByMajsoulAccountId: {
        name: "FindByMajsoulAccountId",
        handler: service.FindByMajsoulAccountId,
        input: {
          protobuf: PersonsFindByMajsoulIdsPayload,
          json: PersonsFindByMajsoulIdsPayloadJSON
        },
        output: {
          protobuf: PersonsFindByTenhouIdsResponse,
          json: PersonsFindByTenhouIdsResponseJSON
        }
      },
      FindByTitle: {
        name: "FindByTitle",
        handler: service.FindByTitle,
        input: {
          protobuf: PersonsFindByTitlePayload,
          json: PersonsFindByTitlePayloadJSON
        },
        output: {
          protobuf: PersonsFindByTitleResponse,
          json: PersonsFindByTitleResponseJSON
        }
      },
      GetEventAdmins: {
        name: "GetEventAdmins",
        handler: service.GetEventAdmins,
        input: {
          protobuf: AccessGetEventAdminsPayload,
          json: AccessGetEventAdminsPayloadJSON
        },
        output: {
          protobuf: AccessGetEventAdminsResponse,
          json: AccessGetEventAdminsResponseJSON
        }
      },
      GetEventReferees: {
        name: "GetEventReferees",
        handler: service.GetEventReferees,
        input: {
          protobuf: AccessGetEventRefereesPayload,
          json: AccessGetEventRefereesPayloadJSON
        },
        output: {
          protobuf: AccessGetEventRefereesResponse,
          json: AccessGetEventRefereesResponseJSON
        }
      },
      GetMajsoulNicknames: {
        name: "GetMajsoulNicknames",
        handler: service.GetMajsoulNicknames,
        input: {
          protobuf: PersonsGetMajsoulNicknamesPayload,
          json: PersonsGetMajsoulNicknamesPayloadJSON
        },
        output: {
          protobuf: PersonsGetMajsoulNicknamesResponse,
          json: PersonsGetMajsoulNicknamesResponseJSON
        }
      },
      GetSuperadminFlag: {
        name: "GetSuperadminFlag",
        handler: service.GetSuperadminFlag,
        input: {
          protobuf: AccessGetSuperadminFlagPayload,
          json: AccessGetSuperadminFlagPayloadJSON
        },
        output: {
          protobuf: AccessGetSuperadminFlagResponse,
          json: AccessGetSuperadminFlagResponseJSON
        }
      },
      GetOwnedEventIds: {
        name: "GetOwnedEventIds",
        handler: service.GetOwnedEventIds,
        input: {
          protobuf: AccessGetOwnedEventIdsPayload,
          json: AccessGetOwnedEventIdsPayloadJSON
        },
        output: {
          protobuf: AccessGetOwnedEventIdsResponse,
          json: AccessGetOwnedEventIdsResponseJSON
        }
      },
      AddRuleForPerson: {
        name: "AddRuleForPerson",
        handler: service.AddRuleForPerson,
        input: {
          protobuf: AccessAddRuleForPersonPayload,
          json: AccessAddRuleForPersonPayloadJSON
        },
        output: {
          protobuf: AccessAddRuleForPersonResponse,
          json: AccessAddRuleForPersonResponseJSON
        }
      },
      DeleteRuleForPerson: {
        name: "DeleteRuleForPerson",
        handler: service.DeleteRuleForPerson,
        input: {
          protobuf: AccessDeleteRuleForPersonPayload,
          json: AccessDeleteRuleForPersonPayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      CreateAccount: {
        name: "CreateAccount",
        handler: service.CreateAccount,
        input: {
          protobuf: PersonsCreateAccountPayload,
          json: PersonsCreateAccountPayloadJSON
        },
        output: {
          protobuf: PersonsCreateAccountResponse,
          json: PersonsCreateAccountResponseJSON
        }
      },
      GetNotificationsSettings: {
        name: "GetNotificationsSettings",
        handler: service.GetNotificationsSettings,
        input: {
          protobuf: PersonsGetNotificationsSettingsPayload,
          json: PersonsGetNotificationsSettingsPayloadJSON
        },
        output: {
          protobuf: PersonsGetNotificationsSettingsResponse,
          json: PersonsGetNotificationsSettingsResponseJSON
        }
      },
      SetNotificationsSettings: {
        name: "SetNotificationsSettings",
        handler: service.SetNotificationsSettings,
        input: {
          protobuf: PersonsSetNotificationsSettingsPayload,
          json: PersonsSetNotificationsSettingsPayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      E2eCreateAccounts: {
        name: "E2eCreateAccounts",
        handler: service.E2eCreateAccounts,
        input: {
          protobuf: E2eCreateAccountsPayload,
          json: E2eCreateAccountsPayloadJSON
        },
        output: {
          protobuf: E2eCreateAccountsResponse,
          json: E2eCreateAccountsResponseJSON
        }
      },
      E2eRegisterPlayers: {
        name: "E2eRegisterPlayers",
        handler: service.E2eRegisterPlayers,
        input: {
          protobuf: E2eEventPlayersPayload,
          json: E2eEventPlayersPayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      },
      E2eUnregisterPlayers: {
        name: "E2eUnregisterPlayers",
        handler: service.E2eUnregisterPlayers,
        input: {
          protobuf: E2eEventPlayersPayload,
          json: E2eEventPlayersPayloadJSON
        },
        output: {
          protobuf: protoAtoms.GenericSuccessResponse,
          json: protoAtoms.GenericSuccessResponseJSON
        }
      }
    }
  };
}
export const OnlineRank = {
  NOVICE: "NOVICE",
  ROOKIE: "ROOKIE",
  ADVANCED: "ADVANCED",
  EXPERT: "EXPERT",
  MASTER: "MASTER",
  GRANDMASTER: "GRANDMASTER",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "NOVICE";
      }
      case 1: {
        return "ROOKIE";
      }
      case 2: {
        return "ADVANCED";
      }
      case 3: {
        return "EXPERT";
      }
      case 4: {
        return "MASTER";
      }
      case 5: {
        return "GRANDMASTER";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "NOVICE": {
        return 0;
      }
      case "ROOKIE": {
        return 1;
      }
      case "ADVANCED": {
        return 2;
      }
      case "EXPERT": {
        return 3;
      }
      case "MASTER": {
        return 4;
      }
      case "GRANDMASTER": {
        return 5;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const OnlineTicketType = {
  SILVER: "SILVER",
  GOLD: "GOLD",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "SILVER";
      }
      case 1: {
        return "GOLD";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "SILVER": {
        return 0;
      }
      case "GOLD": {
        return 1;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const OnlineChallengeStatus = {
  OFFERED: "OFFERED",
  PLAYING: "PLAYING",
  WON: "WON",
  LOST: "LOST",
  DECLINED: "DECLINED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "OFFERED";
      }
      case 1: {
        return "PLAYING";
      }
      case 2: {
        return "WON";
      }
      case 3: {
        return "LOST";
      }
      case 4: {
        return "DECLINED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "OFFERED": {
        return 0;
      }
      case "PLAYING": {
        return 1;
      }
      case "WON": {
        return 2;
      }
      case "LOST": {
        return 3;
      }
      case "DECLINED": {
        return 4;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const AccountStatisticsPayload = {
  /**
   * Serializes AccountStatisticsPayload to protobuf.
   */
  encode: function(_msg) {
    return new Uint8Array();
  },
  /**
   * Deserializes AccountStatisticsPayload from protobuf.
   */
  decode: function(_bytes) {
    return {};
  },
  /**
   * Initializes AccountStatisticsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg, writer) {
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(_msg, _reader) {
    return _msg;
  }
};
export const AccountStatisticsResponse = {
  /**
   * Serializes AccountStatisticsResponse to protobuf.
   */
  encode: function(msg) {
    return AccountStatisticsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccountStatisticsResponse from protobuf.
   */
  decode: function(bytes) {
    return AccountStatisticsResponse._readMessage(
      AccountStatisticsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccountStatisticsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      totalAccounts: 0,
      activeAccounts: 0,
      activeSince: "",
      generatedAt: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.totalAccounts) {
      writer.writeUint32(1, msg.totalAccounts);
    }
    if (msg.activeAccounts) {
      writer.writeUint32(2, msg.activeAccounts);
    }
    if (msg.activeSince) {
      writer.writeString(3, msg.activeSince);
    }
    if (msg.generatedAt) {
      writer.writeString(4, msg.generatedAt);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.totalAccounts = reader.readUint32();
          break;
        }
        case 2: {
          msg.activeAccounts = reader.readUint32();
          break;
        }
        case 3: {
          msg.activeSince = reader.readString();
          break;
        }
        case 4: {
          msg.generatedAt = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineRating = {
  /**
   * Serializes OnlineRating to protobuf.
   */
  encode: function(msg) {
    return OnlineRating._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineRating from protobuf.
   */
  decode: function(bytes) {
    return OnlineRating._readMessage(
      OnlineRating.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineRating with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      rating: 0,
      rank: OnlineRank._fromInt(0),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.rating) {
      writer.writeDouble(2, msg.rating);
    }
    if (msg.rank && OnlineRank._toInt(msg.rank)) {
      writer.writeEnum(3, OnlineRank._toInt(msg.rank));
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.rating = reader.readDouble();
          break;
        }
        case 3: {
          msg.rank = OnlineRank._fromInt(reader.readEnum());
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GetOnlineRatingsPayload = {
  /**
   * Serializes GetOnlineRatingsPayload to protobuf.
   */
  encode: function(msg) {
    return GetOnlineRatingsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GetOnlineRatingsPayload from protobuf.
   */
  decode: function(bytes) {
    return GetOnlineRatingsPayload._readMessage(
      GetOnlineRatingsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GetOnlineRatingsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personIds?.length) {
      writer.writePackedInt32(1, msg.personIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.personIds.push(...reader.readPackedInt32());
          } else {
            msg.personIds.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GetOnlineRatingsResponse = {
  /**
   * Serializes GetOnlineRatingsResponse to protobuf.
   */
  encode: function(msg) {
    return GetOnlineRatingsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GetOnlineRatingsResponse from protobuf.
   */
  decode: function(bytes) {
    return GetOnlineRatingsResponse._readMessage(
      GetOnlineRatingsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GetOnlineRatingsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ratings: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ratings?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.ratings,
        OnlineRating._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlineRating.initialize();
          reader.readMessage(m, OnlineRating._readMessage);
          msg.ratings.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const UpdateOnlineNicknamePayload = {
  /**
   * Serializes UpdateOnlineNicknamePayload to protobuf.
   */
  encode: function(msg) {
    return UpdateOnlineNicknamePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes UpdateOnlineNicknamePayload from protobuf.
   */
  decode: function(bytes) {
    return UpdateOnlineNicknamePayload._readMessage(
      UpdateOnlineNicknamePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes UpdateOnlineNicknamePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      nickname: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.nickname) {
      writer.writeString(1, msg.nickname);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.nickname = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineAccountPayload = {
  /**
   * Serializes OnlineAccountPayload to protobuf.
   */
  encode: function(_msg) {
    return new Uint8Array();
  },
  /**
   * Deserializes OnlineAccountPayload from protobuf.
   */
  decode: function(_bytes) {
    return {};
  },
  /**
   * Initializes OnlineAccountPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg, writer) {
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(_msg, _reader) {
    return _msg;
  }
};
export const OnlineAccount = {
  /**
   * Serializes OnlineAccount to protobuf.
   */
  encode: function(msg) {
    return OnlineAccount._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineAccount from protobuf.
   */
  decode: function(bytes) {
    return OnlineAccount._readMessage(
      OnlineAccount.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineAccount with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      rating: OnlineRating.initialize(),
      coins: 0,
      nextCoinRefillAt: 0,
      canRefillCoins: false,
      silverTickets: 0,
      goldTickets: 0,
      welcomeCompleted: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.rating) {
      writer.writeMessage(1, msg.rating, OnlineRating._writeMessage);
    }
    if (msg.coins) {
      writer.writeInt32(2, msg.coins);
    }
    if (msg.nextCoinRefillAt) {
      writer.writeDouble(3, msg.nextCoinRefillAt);
    }
    if (msg.canRefillCoins) {
      writer.writeBool(4, msg.canRefillCoins);
    }
    if (msg.silverTickets) {
      writer.writeInt32(5, msg.silverTickets);
    }
    if (msg.goldTickets) {
      writer.writeInt32(6, msg.goldTickets);
    }
    if (msg.welcomeCompleted) {
      writer.writeBool(7, msg.welcomeCompleted);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.rating, OnlineRating._readMessage);
          break;
        }
        case 2: {
          msg.coins = reader.readInt32();
          break;
        }
        case 3: {
          msg.nextCoinRefillAt = reader.readDouble();
          break;
        }
        case 4: {
          msg.canRefillCoins = reader.readBool();
          break;
        }
        case 5: {
          msg.silverTickets = reader.readInt32();
          break;
        }
        case 6: {
          msg.goldTickets = reader.readInt32();
          break;
        }
        case 7: {
          msg.welcomeCompleted = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineCharacter = {
  /**
   * Serializes OnlineCharacter to protobuf.
   */
  encode: function(msg) {
    return OnlineCharacter._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineCharacter from protobuf.
   */
  decode: function(bytes) {
    return OnlineCharacter._readMessage(
      OnlineCharacter.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineCharacter with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeString(1, msg.id);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineTicketOffer = {
  /**
   * Serializes OnlineTicketOffer to protobuf.
   */
  encode: function(msg) {
    return OnlineTicketOffer._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineTicketOffer from protobuf.
   */
  decode: function(bytes) {
    return OnlineTicketOffer._readMessage(
      OnlineTicketOffer.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineTicketOffer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      type: OnlineTicketType._fromInt(0),
      price: 0,
      successPercent: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.type && OnlineTicketType._toInt(msg.type)) {
      writer.writeEnum(1, OnlineTicketType._toInt(msg.type));
    }
    if (msg.price) {
      writer.writeInt32(2, msg.price);
    }
    if (msg.successPercent) {
      writer.writeInt32(3, msg.successPercent);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.type = OnlineTicketType._fromInt(reader.readEnum());
          break;
        }
        case 2: {
          msg.price = reader.readInt32();
          break;
        }
        case 3: {
          msg.successPercent = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineCharacterCollection = {
  /**
   * Serializes OnlineCharacterCollection to protobuf.
   */
  encode: function(msg) {
    return OnlineCharacterCollection._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineCharacterCollection from protobuf.
   */
  decode: function(bytes) {
    return OnlineCharacterCollection._readMessage(
      OnlineCharacterCollection.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineCharacterCollection with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characters: [],
      ownedCharacterIds: [],
      selectedCharacterId: "",
      ticketOffers: [],
      gems: 0,
      outfitPrice: 0,
      unlockedBondCharacterIds: [],
      activeBondCharacterIds: [],
      outfitProgress: [],
      characterChallenge: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.characters?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.characters,
        OnlineCharacter._writeMessage
      );
    }
    if (msg.ownedCharacterIds?.length) {
      writer.writeRepeatedString(2, msg.ownedCharacterIds);
    }
    if (msg.selectedCharacterId) {
      writer.writeString(3, msg.selectedCharacterId);
    }
    if (msg.ticketOffers?.length) {
      writer.writeRepeatedMessage(
        4,
        msg.ticketOffers,
        OnlineTicketOffer._writeMessage
      );
    }
    if (msg.gems) {
      writer.writeInt32(5, msg.gems);
    }
    if (msg.outfitPrice) {
      writer.writeInt32(6, msg.outfitPrice);
    }
    if (msg.unlockedBondCharacterIds?.length) {
      writer.writeRepeatedString(7, msg.unlockedBondCharacterIds);
    }
    if (msg.activeBondCharacterIds?.length) {
      writer.writeRepeatedString(8, msg.activeBondCharacterIds);
    }
    if (msg.outfitProgress?.length) {
      writer.writeRepeatedMessage(
        9,
        msg.outfitProgress,
        OnlineOutfitProgress._writeMessage
      );
    }
    if (msg.characterChallenge != void 0) {
      writer.writeMessage(
        10,
        msg.characterChallenge,
        OnlineCharacterChallenge._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlineCharacter.initialize();
          reader.readMessage(m, OnlineCharacter._readMessage);
          msg.characters.push(m);
          break;
        }
        case 2: {
          msg.ownedCharacterIds.push(reader.readString());
          break;
        }
        case 3: {
          msg.selectedCharacterId = reader.readString();
          break;
        }
        case 4: {
          const m = OnlineTicketOffer.initialize();
          reader.readMessage(m, OnlineTicketOffer._readMessage);
          msg.ticketOffers.push(m);
          break;
        }
        case 5: {
          msg.gems = reader.readInt32();
          break;
        }
        case 6: {
          msg.outfitPrice = reader.readInt32();
          break;
        }
        case 7: {
          msg.unlockedBondCharacterIds.push(reader.readString());
          break;
        }
        case 8: {
          msg.activeBondCharacterIds.push(reader.readString());
          break;
        }
        case 9: {
          const m = OnlineOutfitProgress.initialize();
          reader.readMessage(m, OnlineOutfitProgress._readMessage);
          msg.outfitProgress.push(m);
          break;
        }
        case 10: {
          msg.characterChallenge = OnlineCharacterChallenge.initialize();
          reader.readMessage(
            msg.characterChallenge,
            OnlineCharacterChallenge._readMessage
          );
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineCharacterChallenge = {
  /**
   * Serializes OnlineCharacterChallenge to protobuf.
   */
  encode: function(msg) {
    return OnlineCharacterChallenge._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineCharacterChallenge from protobuf.
   */
  decode: function(bytes) {
    return OnlineCharacterChallenge._readMessage(
      OnlineCharacterChallenge.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineCharacterChallenge with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      characterId: "",
      status: OnlineChallengeStatus._fromInt(0),
      matchId: "",
      playerScore: 0,
      targetScore: 0,
      awardedGems: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeString(1, msg.id);
    }
    if (msg.characterId) {
      writer.writeString(2, msg.characterId);
    }
    if (msg.status && OnlineChallengeStatus._toInt(msg.status)) {
      writer.writeEnum(3, OnlineChallengeStatus._toInt(msg.status));
    }
    if (msg.matchId) {
      writer.writeString(4, msg.matchId);
    }
    if (msg.playerScore) {
      writer.writeInt32(5, msg.playerScore);
    }
    if (msg.targetScore) {
      writer.writeInt32(6, msg.targetScore);
    }
    if (msg.awardedGems) {
      writer.writeInt32(7, msg.awardedGems);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readString();
          break;
        }
        case 2: {
          msg.characterId = reader.readString();
          break;
        }
        case 3: {
          msg.status = OnlineChallengeStatus._fromInt(reader.readEnum());
          break;
        }
        case 4: {
          msg.matchId = reader.readString();
          break;
        }
        case 5: {
          msg.playerScore = reader.readInt32();
          break;
        }
        case 6: {
          msg.targetScore = reader.readInt32();
          break;
        }
        case 7: {
          msg.awardedGems = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineCharacterChallengeRequest = {
  /**
   * Serializes OnlineCharacterChallengeRequest to protobuf.
   */
  encode: function(msg) {
    return OnlineCharacterChallengeRequest._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineCharacterChallengeRequest from protobuf.
   */
  decode: function(bytes) {
    return OnlineCharacterChallengeRequest._readMessage(
      OnlineCharacterChallengeRequest.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineCharacterChallengeRequest with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      challengeId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.challengeId) {
      writer.writeString(1, msg.challengeId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.challengeId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const StartOnlineCharacterChallengePayload = {
  /**
   * Serializes StartOnlineCharacterChallengePayload to protobuf.
   */
  encode: function(msg) {
    return StartOnlineCharacterChallengePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes StartOnlineCharacterChallengePayload from protobuf.
   */
  decode: function(bytes) {
    return StartOnlineCharacterChallengePayload._readMessage(
      StartOnlineCharacterChallengePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes StartOnlineCharacterChallengePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      challengeId: "",
      personId: 0,
      matchId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.challengeId) {
      writer.writeString(1, msg.challengeId);
    }
    if (msg.personId) {
      writer.writeInt32(2, msg.personId);
    }
    if (msg.matchId) {
      writer.writeString(3, msg.matchId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.challengeId = reader.readString();
          break;
        }
        case 2: {
          msg.personId = reader.readInt32();
          break;
        }
        case 3: {
          msg.matchId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const FinishOnlineCharacterChallengePayload = {
  /**
   * Serializes FinishOnlineCharacterChallengePayload to protobuf.
   */
  encode: function(msg) {
    return FinishOnlineCharacterChallengePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes FinishOnlineCharacterChallengePayload from protobuf.
   */
  decode: function(bytes) {
    return FinishOnlineCharacterChallengePayload._readMessage(
      FinishOnlineCharacterChallengePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes FinishOnlineCharacterChallengePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      challengeId: "",
      personId: 0,
      matchId: "",
      playerScore: 0,
      targetScore: 0,
      forfeited: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.challengeId) {
      writer.writeString(1, msg.challengeId);
    }
    if (msg.personId) {
      writer.writeInt32(2, msg.personId);
    }
    if (msg.matchId) {
      writer.writeString(3, msg.matchId);
    }
    if (msg.playerScore) {
      writer.writeInt32(4, msg.playerScore);
    }
    if (msg.targetScore) {
      writer.writeInt32(5, msg.targetScore);
    }
    if (msg.forfeited) {
      writer.writeBool(6, msg.forfeited);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.challengeId = reader.readString();
          break;
        }
        case 2: {
          msg.personId = reader.readInt32();
          break;
        }
        case 3: {
          msg.matchId = reader.readString();
          break;
        }
        case 4: {
          msg.playerScore = reader.readInt32();
          break;
        }
        case 5: {
          msg.targetScore = reader.readInt32();
          break;
        }
        case 6: {
          msg.forfeited = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineOutfitProgress = {
  /**
   * Serializes OnlineOutfitProgress to protobuf.
   */
  encode: function(msg) {
    return OnlineOutfitProgress._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineOutfitProgress from protobuf.
   */
  decode: function(bytes) {
    return OnlineOutfitProgress._readMessage(
      OnlineOutfitProgress.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineOutfitProgress with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      spentGems: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.characterId) {
      writer.writeString(1, msg.characterId);
    }
    if (msg.spentGems) {
      writer.writeInt32(2, msg.spentGems);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.characterId = reader.readString();
          break;
        }
        case 2: {
          msg.spentGems = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const ContributeOnlineOutfitPayload = {
  /**
   * Serializes ContributeOnlineOutfitPayload to protobuf.
   */
  encode: function(msg) {
    return ContributeOnlineOutfitPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes ContributeOnlineOutfitPayload from protobuf.
   */
  decode: function(bytes) {
    return ContributeOnlineOutfitPayload._readMessage(
      ContributeOnlineOutfitPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes ContributeOnlineOutfitPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      amount: 0,
      requestId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.characterId) {
      writer.writeString(1, msg.characterId);
    }
    if (msg.amount) {
      writer.writeInt32(2, msg.amount);
    }
    if (msg.requestId) {
      writer.writeString(3, msg.requestId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.characterId = reader.readString();
          break;
        }
        case 2: {
          msg.amount = reader.readInt32();
          break;
        }
        case 3: {
          msg.requestId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlinePlayerCharacter = {
  /**
   * Serializes OnlinePlayerCharacter to protobuf.
   */
  encode: function(msg) {
    return OnlinePlayerCharacter._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlinePlayerCharacter from protobuf.
   */
  decode: function(bytes) {
    return OnlinePlayerCharacter._readMessage(
      OnlinePlayerCharacter.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlinePlayerCharacter with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      characterId: "",
      bondOutfit: false,
      bondUnlocked: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.characterId) {
      writer.writeString(2, msg.characterId);
    }
    if (msg.bondOutfit) {
      writer.writeBool(3, msg.bondOutfit);
    }
    if (msg.bondUnlocked) {
      writer.writeBool(4, msg.bondUnlocked);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.characterId = reader.readString();
          break;
        }
        case 3: {
          msg.bondOutfit = reader.readBool();
          break;
        }
        case 4: {
          msg.bondUnlocked = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GetPlayerCharactersResponse = {
  /**
   * Serializes GetPlayerCharactersResponse to protobuf.
   */
  encode: function(msg) {
    return GetPlayerCharactersResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GetPlayerCharactersResponse from protobuf.
   */
  decode: function(bytes) {
    return GetPlayerCharactersResponse._readMessage(
      GetPlayerCharactersResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GetPlayerCharactersResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.players?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.players,
        OnlinePlayerCharacter._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlinePlayerCharacter.initialize();
          reader.readMessage(m, OnlinePlayerCharacter._readMessage);
          msg.players.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineTicketRequest = {
  /**
   * Serializes OnlineTicketRequest to protobuf.
   */
  encode: function(msg) {
    return OnlineTicketRequest._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineTicketRequest from protobuf.
   */
  decode: function(bytes) {
    return OnlineTicketRequest._readMessage(
      OnlineTicketRequest.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineTicketRequest with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      type: OnlineTicketType._fromInt(0),
      requestId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.type && OnlineTicketType._toInt(msg.type)) {
      writer.writeEnum(1, OnlineTicketType._toInt(msg.type));
    }
    if (msg.requestId) {
      writer.writeString(2, msg.requestId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.type = OnlineTicketType._fromInt(reader.readEnum());
          break;
        }
        case 2: {
          msg.requestId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineTicketResult = {
  /**
   * Serializes OnlineTicketResult to protobuf.
   */
  encode: function(msg) {
    return OnlineTicketResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineTicketResult from protobuf.
   */
  decode: function(bytes) {
    return OnlineTicketResult._readMessage(
      OnlineTicketResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineTicketResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      account: OnlineAccount.initialize(),
      collection: OnlineCharacterCollection.initialize(),
      acquiredCharacterId: void 0,
      awardedGems: 0,
      characterChallenge: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.account) {
      writer.writeMessage(1, msg.account, OnlineAccount._writeMessage);
    }
    if (msg.collection) {
      writer.writeMessage(
        2,
        msg.collection,
        OnlineCharacterCollection._writeMessage
      );
    }
    if (msg.acquiredCharacterId != void 0) {
      writer.writeString(3, msg.acquiredCharacterId);
    }
    if (msg.awardedGems) {
      writer.writeInt32(4, msg.awardedGems);
    }
    if (msg.characterChallenge != void 0) {
      writer.writeMessage(
        5,
        msg.characterChallenge,
        OnlineCharacterChallenge._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.account, OnlineAccount._readMessage);
          break;
        }
        case 2: {
          reader.readMessage(
            msg.collection,
            OnlineCharacterCollection._readMessage
          );
          break;
        }
        case 3: {
          msg.acquiredCharacterId = reader.readString();
          break;
        }
        case 4: {
          msg.awardedGems = reader.readInt32();
          break;
        }
        case 5: {
          msg.characterChallenge = OnlineCharacterChallenge.initialize();
          reader.readMessage(
            msg.characterChallenge,
            OnlineCharacterChallenge._readMessage
          );
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SelectOnlineCharacterPayload = {
  /**
   * Serializes SelectOnlineCharacterPayload to protobuf.
   */
  encode: function(msg) {
    return SelectOnlineCharacterPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SelectOnlineCharacterPayload from protobuf.
   */
  decode: function(bytes) {
    return SelectOnlineCharacterPayload._readMessage(
      SelectOnlineCharacterPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SelectOnlineCharacterPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.characterId) {
      writer.writeString(1, msg.characterId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.characterId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const TournamentBotPlayersResponse = {
  /**
   * Serializes TournamentBotPlayersResponse to protobuf.
   */
  encode: function(msg) {
    return TournamentBotPlayersResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes TournamentBotPlayersResponse from protobuf.
   */
  decode: function(bytes) {
    return TournamentBotPlayersResponse._readMessage(
      TournamentBotPlayersResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes TournamentBotPlayersResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personIds?.length) {
      writer.writePackedInt32(1, msg.personIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.personIds.push(...reader.readPackedInt32());
          } else {
            msg.personIds.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SelectOnlineOutfitPayload = {
  /**
   * Serializes SelectOnlineOutfitPayload to protobuf.
   */
  encode: function(msg) {
    return SelectOnlineOutfitPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SelectOnlineOutfitPayload from protobuf.
   */
  decode: function(bytes) {
    return SelectOnlineOutfitPayload._readMessage(
      SelectOnlineOutfitPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SelectOnlineOutfitPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      bondOutfit: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.characterId) {
      writer.writeString(1, msg.characterId);
    }
    if (msg.bondOutfit) {
      writer.writeBool(2, msg.bondOutfit);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.characterId = reader.readString();
          break;
        }
        case 2: {
          msg.bondOutfit = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineSessionPlayer = {
  /**
   * Serializes OnlineSessionPlayer to protobuf.
   */
  encode: function(msg) {
    return OnlineSessionPlayer._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineSessionPlayer from protobuf.
   */
  decode: function(bytes) {
    return OnlineSessionPlayer._readMessage(
      OnlineSessionPlayer.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineSessionPlayer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      startingScore: 0,
      finalScore: 0,
      bot: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.startingScore) {
      writer.writeInt32(2, msg.startingScore);
    }
    if (msg.finalScore) {
      writer.writeInt32(3, msg.finalScore);
    }
    if (msg.bot != void 0) {
      writer.writeMessage(4, msg.bot, OnlineSessionBot._writeMessage);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.startingScore = reader.readInt32();
          break;
        }
        case 3: {
          msg.finalScore = reader.readInt32();
          break;
        }
        case 4: {
          msg.bot = OnlineSessionBot.initialize();
          reader.readMessage(msg.bot, OnlineSessionBot._readMessage);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineSessionBot = {
  /**
   * Serializes OnlineSessionBot to protobuf.
   */
  encode: function(msg) {
    return OnlineSessionBot._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineSessionBot from protobuf.
   */
  decode: function(bytes) {
    return OnlineSessionBot._readMessage(
      OnlineSessionBot.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineSessionBot with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      rating: 0,
      rank: OnlineRank._fromInt(0),
      coins: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.rating) {
      writer.writeDouble(1, msg.rating);
    }
    if (msg.rank && OnlineRank._toInt(msg.rank)) {
      writer.writeEnum(2, OnlineRank._toInt(msg.rank));
    }
    if (msg.coins) {
      writer.writeInt32(3, msg.coins);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.rating = reader.readDouble();
          break;
        }
        case 2: {
          msg.rank = OnlineRank._fromInt(reader.readEnum());
          break;
        }
        case 3: {
          msg.coins = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RecordOnlineSessionPayload = {
  /**
   * Serializes RecordOnlineSessionPayload to protobuf.
   */
  encode: function(msg) {
    return RecordOnlineSessionPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RecordOnlineSessionPayload from protobuf.
   */
  decode: function(bytes) {
    return RecordOnlineSessionPayload._readMessage(
      RecordOnlineSessionPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RecordOnlineSessionPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      matchId: "",
      lobbyId: 0,
      players: [],
      game: void 0,
      friendly: void 0,
      practice: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.matchId) {
      writer.writeString(1, msg.matchId);
    }
    if (msg.lobbyId) {
      writer.writeInt32(2, msg.lobbyId);
    }
    if (msg.players?.length) {
      writer.writeRepeatedMessage(
        3,
        msg.players,
        OnlineSessionPlayer._writeMessage
      );
    }
    if (msg.game != void 0) {
      writer.writeString(4, msg.game);
    }
    if (msg.friendly != void 0) {
      writer.writeBool(5, msg.friendly);
    }
    if (msg.practice != void 0) {
      writer.writeBool(6, msg.practice);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.matchId = reader.readString();
          break;
        }
        case 2: {
          msg.lobbyId = reader.readInt32();
          break;
        }
        case 3: {
          const m = OnlineSessionPlayer.initialize();
          reader.readMessage(m, OnlineSessionPlayer._readMessage);
          msg.players.push(m);
          break;
        }
        case 4: {
          msg.game = reader.readString();
          break;
        }
        case 5: {
          msg.friendly = reader.readBool();
          break;
        }
        case 6: {
          msg.practice = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GamingAccountsClaimPayload = {
  /**
   * Serializes GamingAccountsClaimPayload to protobuf.
   */
  encode: function(msg) {
    return GamingAccountsClaimPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GamingAccountsClaimPayload from protobuf.
   */
  decode: function(bytes) {
    return GamingAccountsClaimPayload._readMessage(
      GamingAccountsClaimPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GamingAccountsClaimPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      matchId: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personIds?.length) {
      writer.writePackedInt32(1, msg.personIds);
    }
    if (msg.matchId != void 0) {
      writer.writeString(2, msg.matchId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.personIds.push(...reader.readPackedInt32());
          } else {
            msg.personIds.push(reader.readInt32());
          }
          break;
        }
        case 2: {
          msg.matchId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const CreditGamingAchievementPayload = {
  /**
   * Serializes CreditGamingAchievementPayload to protobuf.
   */
  encode: function(msg) {
    return CreditGamingAchievementPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes CreditGamingAchievementPayload from protobuf.
   */
  decode: function(bytes) {
    return CreditGamingAchievementPayload._readMessage(
      CreditGamingAchievementPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes CreditGamingAchievementPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      achievementId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.achievementId) {
      writer.writeString(2, msg.achievementId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.achievementId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const CreditGamingAchievementResponse = {
  /**
   * Serializes CreditGamingAchievementResponse to protobuf.
   */
  encode: function(msg) {
    return CreditGamingAchievementResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes CreditGamingAchievementResponse from protobuf.
   */
  decode: function(bytes) {
    return CreditGamingAchievementResponse._readMessage(
      CreditGamingAchievementResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes CreditGamingAchievementResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      account: OnlineAccount.initialize(),
      claimedAt: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.account) {
      writer.writeMessage(1, msg.account, OnlineAccount._writeMessage);
    }
    if (msg.claimedAt) {
      writer.writeString(2, msg.claimedAt);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.account, OnlineAccount._readMessage);
          break;
        }
        case 2: {
          msg.claimedAt = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const GamingAccountsClaimResponse = {
  /**
   * Serializes GamingAccountsClaimResponse to protobuf.
   */
  encode: function(msg) {
    return GamingAccountsClaimResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes GamingAccountsClaimResponse from protobuf.
   */
  decode: function(bytes) {
    return GamingAccountsClaimResponse._readMessage(
      GamingAccountsClaimResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes GamingAccountsClaimResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ratings: [],
      legacyFingerprint: void 0,
      legacyChanges: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ratings?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.ratings,
        OnlineRating._writeMessage
      );
    }
    if (msg.legacyFingerprint != void 0) {
      writer.writeString(2, msg.legacyFingerprint);
    }
    if (msg.legacyChanges?.length) {
      writer.writeRepeatedMessage(
        3,
        msg.legacyChanges,
        OnlineRatingChange._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlineRating.initialize();
          reader.readMessage(m, OnlineRating._readMessage);
          msg.ratings.push(m);
          break;
        }
        case 2: {
          msg.legacyFingerprint = reader.readString();
          break;
        }
        case 3: {
          const m = OnlineRatingChange.initialize();
          reader.readMessage(m, OnlineRatingChange._readMessage);
          msg.legacyChanges.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineRatingChange = {
  /**
   * Serializes OnlineRatingChange to protobuf.
   */
  encode: function(msg) {
    return OnlineRatingChange._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineRatingChange from protobuf.
   */
  decode: function(bytes) {
    return OnlineRatingChange._readMessage(
      OnlineRatingChange.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineRatingChange with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      before: 0,
      after: 0,
      rankBefore: OnlineRank._fromInt(0),
      rankAfter: OnlineRank._fromInt(0),
      place: 0,
      coinsBefore: void 0,
      coinsAfter: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.before) {
      writer.writeDouble(2, msg.before);
    }
    if (msg.after) {
      writer.writeDouble(3, msg.after);
    }
    if (msg.rankBefore && OnlineRank._toInt(msg.rankBefore)) {
      writer.writeEnum(4, OnlineRank._toInt(msg.rankBefore));
    }
    if (msg.rankAfter && OnlineRank._toInt(msg.rankAfter)) {
      writer.writeEnum(5, OnlineRank._toInt(msg.rankAfter));
    }
    if (msg.place) {
      writer.writeInt32(6, msg.place);
    }
    if (msg.coinsBefore != void 0) {
      writer.writeInt32(7, msg.coinsBefore);
    }
    if (msg.coinsAfter != void 0) {
      writer.writeInt32(8, msg.coinsAfter);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.before = reader.readDouble();
          break;
        }
        case 3: {
          msg.after = reader.readDouble();
          break;
        }
        case 4: {
          msg.rankBefore = OnlineRank._fromInt(reader.readEnum());
          break;
        }
        case 5: {
          msg.rankAfter = OnlineRank._fromInt(reader.readEnum());
          break;
        }
        case 6: {
          msg.place = reader.readInt32();
          break;
        }
        case 7: {
          msg.coinsBefore = reader.readInt32();
          break;
        }
        case 8: {
          msg.coinsAfter = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const RecordOnlineSessionResponse = {
  /**
   * Serializes RecordOnlineSessionResponse to protobuf.
   */
  encode: function(msg) {
    return RecordOnlineSessionResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes RecordOnlineSessionResponse from protobuf.
   */
  decode: function(bytes) {
    return RecordOnlineSessionResponse._readMessage(
      RecordOnlineSessionResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes RecordOnlineSessionResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      changes: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.changes?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.changes,
        OnlineRatingChange._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlineRatingChange.initialize();
          reader.readMessage(m, OnlineRatingChange._readMessage);
          msg.changes.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const E2eCreateAccountsPayload = {
  /**
   * Serializes E2eCreateAccountsPayload to protobuf.
   */
  encode: function(msg) {
    return E2eCreateAccountsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes E2eCreateAccountsPayload from protobuf.
   */
  decode: function(bytes) {
    return E2eCreateAccountsPayload._readMessage(
      E2eCreateAccountsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes E2eCreateAccountsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.people?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.people,
        PersonsCreateAccountPayload._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = PersonsCreateAccountPayload.initialize();
          reader.readMessage(m, PersonsCreateAccountPayload._readMessage);
          msg.people.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const E2eCreateAccountsResponse = {
  /**
   * Serializes E2eCreateAccountsResponse to protobuf.
   */
  encode: function(msg) {
    return E2eCreateAccountsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes E2eCreateAccountsResponse from protobuf.
   */
  decode: function(bytes) {
    return E2eCreateAccountsResponse._readMessage(
      E2eCreateAccountsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes E2eCreateAccountsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personIds?.length) {
      writer.writePackedInt32(1, msg.personIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.personIds.push(...reader.readPackedInt32());
          } else {
            msg.personIds.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const E2eEventPlayersPayload = {
  /**
   * Serializes E2eEventPlayersPayload to protobuf.
   */
  encode: function(msg) {
    return E2eEventPlayersPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes E2eEventPlayersPayload from protobuf.
   */
  decode: function(bytes) {
    return E2eEventPlayersPayload._readMessage(
      E2eEventPlayersPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes E2eEventPlayersPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.eventId) {
      writer.writeInt32(1, msg.eventId);
    }
    if (msg.personIds?.length) {
      writer.writePackedInt32(2, msg.personIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.eventId = reader.readInt32();
          break;
        }
        case 2: {
          if (reader.isDelimited()) {
            msg.personIds.push(...reader.readPackedInt32());
          } else {
            msg.personIds.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthRequestRegistrationPayload = {
  /**
   * Serializes AuthRequestRegistrationPayload to protobuf.
   */
  encode: function(msg) {
    return AuthRequestRegistrationPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthRequestRegistrationPayload from protobuf.
   */
  decode: function(bytes) {
    return AuthRequestRegistrationPayload._readMessage(
      AuthRequestRegistrationPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthRequestRegistrationPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      title: "",
      password: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.email) {
      writer.writeString(1, msg.email);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.password) {
      writer.writeString(3, msg.password);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.email = reader.readString();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.password = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthRequestRegistrationResponse = {
  /**
   * Serializes AuthRequestRegistrationResponse to protobuf.
   */
  encode: function(msg) {
    return AuthRequestRegistrationResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthRequestRegistrationResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthRequestRegistrationResponse._readMessage(
      AuthRequestRegistrationResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthRequestRegistrationResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      approvalCode: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.approvalCode) {
      writer.writeString(1, msg.approvalCode);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.approvalCode = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthApproveRegistrationPayload = {
  /**
   * Serializes AuthApproveRegistrationPayload to protobuf.
   */
  encode: function(msg) {
    return AuthApproveRegistrationPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthApproveRegistrationPayload from protobuf.
   */
  decode: function(bytes) {
    return AuthApproveRegistrationPayload._readMessage(
      AuthApproveRegistrationPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthApproveRegistrationPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      approvalCode: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.approvalCode) {
      writer.writeString(1, msg.approvalCode);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.approvalCode = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthApproveRegistrationResponse = {
  /**
   * Serializes AuthApproveRegistrationResponse to protobuf.
   */
  encode: function(msg) {
    return AuthApproveRegistrationResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthApproveRegistrationResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthApproveRegistrationResponse._readMessage(
      AuthApproveRegistrationResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthApproveRegistrationResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthAuthorizePayload = {
  /**
   * Serializes AuthAuthorizePayload to protobuf.
   */
  encode: function(msg) {
    return AuthAuthorizePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthAuthorizePayload from protobuf.
   */
  decode: function(bytes) {
    return AuthAuthorizePayload._readMessage(
      AuthAuthorizePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthAuthorizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      password: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.email) {
      writer.writeString(1, msg.email);
    }
    if (msg.password) {
      writer.writeString(2, msg.password);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.email = reader.readString();
          break;
        }
        case 2: {
          msg.password = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthAuthorizeResponse = {
  /**
   * Serializes AuthAuthorizeResponse to protobuf.
   */
  encode: function(msg) {
    return AuthAuthorizeResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthAuthorizeResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthAuthorizeResponse._readMessage(
      AuthAuthorizeResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthAuthorizeResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      authToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.authToken) {
      writer.writeString(2, msg.authToken);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.authToken = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const CodeAccountRegisterPayload = {
  /**
   * Serializes CodeAccountRegisterPayload to protobuf.
   */
  encode: function(msg) {
    return CodeAccountRegisterPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes CodeAccountRegisterPayload from protobuf.
   */
  decode: function(bytes) {
    return CodeAccountRegisterPayload._readMessage(
      CodeAccountRegisterPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes CodeAccountRegisterPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      username: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.username) {
      writer.writeString(1, msg.username);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.username = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const CodeAccountRegisterResponse = {
  /**
   * Serializes CodeAccountRegisterResponse to protobuf.
   */
  encode: function(msg) {
    return CodeAccountRegisterResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes CodeAccountRegisterResponse from protobuf.
   */
  decode: function(bytes) {
    return CodeAccountRegisterResponse._readMessage(
      CodeAccountRegisterResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes CodeAccountRegisterResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      authToken: "",
      passphrase: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.authToken) {
      writer.writeString(2, msg.authToken);
    }
    if (msg.passphrase) {
      writer.writeString(3, msg.passphrase);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.authToken = reader.readString();
          break;
        }
        case 3: {
          msg.passphrase = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const CodePhraseAuthorizePayload = {
  /**
   * Serializes CodePhraseAuthorizePayload to protobuf.
   */
  encode: function(msg) {
    return CodePhraseAuthorizePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes CodePhraseAuthorizePayload from protobuf.
   */
  decode: function(bytes) {
    return CodePhraseAuthorizePayload._readMessage(
      CodePhraseAuthorizePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes CodePhraseAuthorizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      passphrase: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.passphrase) {
      writer.writeString(1, msg.passphrase);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.passphrase = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthQuickAuthorizePayload = {
  /**
   * Serializes AuthQuickAuthorizePayload to protobuf.
   */
  encode: function(msg) {
    return AuthQuickAuthorizePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthQuickAuthorizePayload from protobuf.
   */
  decode: function(bytes) {
    return AuthQuickAuthorizePayload._readMessage(
      AuthQuickAuthorizePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthQuickAuthorizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      authToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.authToken) {
      writer.writeString(2, msg.authToken);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.authToken = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthQuickAuthorizeResponse = {
  /**
   * Serializes AuthQuickAuthorizeResponse to protobuf.
   */
  encode: function(msg) {
    return AuthQuickAuthorizeResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthQuickAuthorizeResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthQuickAuthorizeResponse._readMessage(
      AuthQuickAuthorizeResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthQuickAuthorizeResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      authSuccess: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.authSuccess) {
      writer.writeBool(1, msg.authSuccess);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.authSuccess = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthMePayload = {
  /**
   * Serializes AuthMePayload to protobuf.
   */
  encode: function(_msg) {
    return new Uint8Array();
  },
  /**
   * Deserializes AuthMePayload from protobuf.
   */
  decode: function(_bytes) {
    return {};
  },
  /**
   * Initializes AuthMePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg, writer) {
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(_msg, _reader) {
    return _msg;
  }
};
export const AuthMeResponse = {
  /**
   * Serializes AuthMeResponse to protobuf.
   */
  encode: function(msg) {
    return AuthMeResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthMeResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthMeResponse._readMessage(
      AuthMeResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthMeResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      country: "",
      city: "",
      email: "",
      phone: "",
      tenhouId: "",
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      roninId: "",
      codeAccount: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.country) {
      writer.writeString(2, msg.country);
    }
    if (msg.city) {
      writer.writeString(3, msg.city);
    }
    if (msg.email) {
      writer.writeString(4, msg.email);
    }
    if (msg.phone) {
      writer.writeString(5, msg.phone);
    }
    if (msg.tenhouId) {
      writer.writeString(6, msg.tenhouId);
    }
    if (msg.title) {
      writer.writeString(7, msg.title);
    }
    if (msg.hasAvatar) {
      writer.writeBool(9, msg.hasAvatar);
    }
    if (msg.lastUpdate) {
      writer.writeString(10, msg.lastUpdate);
    }
    if (msg.roninId) {
      writer.writeString(11, msg.roninId);
    }
    if (msg.codeAccount) {
      writer.writeBool(12, msg.codeAccount);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.country = reader.readString();
          break;
        }
        case 3: {
          msg.city = reader.readString();
          break;
        }
        case 4: {
          msg.email = reader.readString();
          break;
        }
        case 5: {
          msg.phone = reader.readString();
          break;
        }
        case 6: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 7: {
          msg.title = reader.readString();
          break;
        }
        case 9: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 10: {
          msg.lastUpdate = reader.readString();
          break;
        }
        case 11: {
          msg.roninId = reader.readString();
          break;
        }
        case 12: {
          msg.codeAccount = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthChangePasswordPayload = {
  /**
   * Serializes AuthChangePasswordPayload to protobuf.
   */
  encode: function(msg) {
    return AuthChangePasswordPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthChangePasswordPayload from protobuf.
   */
  decode: function(bytes) {
    return AuthChangePasswordPayload._readMessage(
      AuthChangePasswordPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthChangePasswordPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      password: "",
      newPassword: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.email) {
      writer.writeString(1, msg.email);
    }
    if (msg.password) {
      writer.writeString(2, msg.password);
    }
    if (msg.newPassword) {
      writer.writeString(3, msg.newPassword);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.email = reader.readString();
          break;
        }
        case 2: {
          msg.password = reader.readString();
          break;
        }
        case 3: {
          msg.newPassword = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthChangePasswordResponse = {
  /**
   * Serializes AuthChangePasswordResponse to protobuf.
   */
  encode: function(msg) {
    return AuthChangePasswordResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthChangePasswordResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthChangePasswordResponse._readMessage(
      AuthChangePasswordResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthChangePasswordResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      authToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.authToken) {
      writer.writeString(1, msg.authToken);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.authToken = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthRequestResetPasswordPayload = {
  /**
   * Serializes AuthRequestResetPasswordPayload to protobuf.
   */
  encode: function(msg) {
    return AuthRequestResetPasswordPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthRequestResetPasswordPayload from protobuf.
   */
  decode: function(bytes) {
    return AuthRequestResetPasswordPayload._readMessage(
      AuthRequestResetPasswordPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthRequestResetPasswordPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.email) {
      writer.writeString(1, msg.email);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.email = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthRequestResetPasswordResponse = {
  /**
   * Serializes AuthRequestResetPasswordResponse to protobuf.
   */
  encode: function(msg) {
    return AuthRequestResetPasswordResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthRequestResetPasswordResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthRequestResetPasswordResponse._readMessage(
      AuthRequestResetPasswordResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthRequestResetPasswordResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      resetToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.resetToken) {
      writer.writeString(1, msg.resetToken);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.resetToken = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthApproveResetPasswordPayload = {
  /**
   * Serializes AuthApproveResetPasswordPayload to protobuf.
   */
  encode: function(msg) {
    return AuthApproveResetPasswordPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthApproveResetPasswordPayload from protobuf.
   */
  decode: function(bytes) {
    return AuthApproveResetPasswordPayload._readMessage(
      AuthApproveResetPasswordPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthApproveResetPasswordPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      resetToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.email) {
      writer.writeString(1, msg.email);
    }
    if (msg.resetToken) {
      writer.writeString(2, msg.resetToken);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.email = reader.readString();
          break;
        }
        case 2: {
          msg.resetToken = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AuthApproveResetPasswordResponse = {
  /**
   * Serializes AuthApproveResetPasswordResponse to protobuf.
   */
  encode: function(msg) {
    return AuthApproveResetPasswordResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AuthApproveResetPasswordResponse from protobuf.
   */
  decode: function(bytes) {
    return AuthApproveResetPasswordResponse._readMessage(
      AuthApproveResetPasswordResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AuthApproveResetPasswordResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      newTmpPassword: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.newTmpPassword) {
      writer.writeString(1, msg.newTmpPassword);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.newTmpPassword = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetEventAdminsPayload = {
  /**
   * Serializes AccessGetEventAdminsPayload to protobuf.
   */
  encode: function(msg) {
    return AccessGetEventAdminsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetEventAdminsPayload from protobuf.
   */
  decode: function(bytes) {
    return AccessGetEventAdminsPayload._readMessage(
      AccessGetEventAdminsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetEventAdminsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.eventId) {
      writer.writeInt32(1, msg.eventId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.eventId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetEventAdminsResponse = {
  /**
   * Serializes AccessGetEventAdminsResponse to protobuf.
   */
  encode: function(msg) {
    return AccessGetEventAdminsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetEventAdminsResponse from protobuf.
   */
  decode: function(bytes) {
    return AccessGetEventAdminsResponse._readMessage(
      AccessGetEventAdminsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetEventAdminsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      admins: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.admins?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.admins,
        protoAtoms.EventAdmin._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.EventAdmin.initialize();
          reader.readMessage(m, protoAtoms.EventAdmin._readMessage);
          msg.admins.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetEventRefereesPayload = {
  /**
   * Serializes AccessGetEventRefereesPayload to protobuf.
   */
  encode: function(msg) {
    return AccessGetEventRefereesPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetEventRefereesPayload from protobuf.
   */
  decode: function(bytes) {
    return AccessGetEventRefereesPayload._readMessage(
      AccessGetEventRefereesPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetEventRefereesPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.eventId) {
      writer.writeInt32(1, msg.eventId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.eventId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetEventRefereesResponse = {
  /**
   * Serializes AccessGetEventRefereesResponse to protobuf.
   */
  encode: function(msg) {
    return AccessGetEventRefereesResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetEventRefereesResponse from protobuf.
   */
  decode: function(bytes) {
    return AccessGetEventRefereesResponse._readMessage(
      AccessGetEventRefereesResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetEventRefereesResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      referees: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.referees?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.referees,
        protoAtoms.EventReferee._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.EventReferee.initialize();
          reader.readMessage(m, protoAtoms.EventReferee._readMessage);
          msg.referees.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetSuperadminFlagPayload = {
  /**
   * Serializes AccessGetSuperadminFlagPayload to protobuf.
   */
  encode: function(msg) {
    return AccessGetSuperadminFlagPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetSuperadminFlagPayload from protobuf.
   */
  decode: function(bytes) {
    return AccessGetSuperadminFlagPayload._readMessage(
      AccessGetSuperadminFlagPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetSuperadminFlagPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetSuperadminFlagResponse = {
  /**
   * Serializes AccessGetSuperadminFlagResponse to protobuf.
   */
  encode: function(msg) {
    return AccessGetSuperadminFlagResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetSuperadminFlagResponse from protobuf.
   */
  decode: function(bytes) {
    return AccessGetSuperadminFlagResponse._readMessage(
      AccessGetSuperadminFlagResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetSuperadminFlagResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      isAdmin: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.isAdmin) {
      writer.writeBool(1, msg.isAdmin);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.isAdmin = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetOwnedEventIdsPayload = {
  /**
   * Serializes AccessGetOwnedEventIdsPayload to protobuf.
   */
  encode: function(msg) {
    return AccessGetOwnedEventIdsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetOwnedEventIdsPayload from protobuf.
   */
  decode: function(bytes) {
    return AccessGetOwnedEventIdsPayload._readMessage(
      AccessGetOwnedEventIdsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetOwnedEventIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessGetOwnedEventIdsResponse = {
  /**
   * Serializes AccessGetOwnedEventIdsResponse to protobuf.
   */
  encode: function(msg) {
    return AccessGetOwnedEventIdsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessGetOwnedEventIdsResponse from protobuf.
   */
  decode: function(bytes) {
    return AccessGetOwnedEventIdsResponse._readMessage(
      AccessGetOwnedEventIdsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessGetOwnedEventIdsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.eventIds?.length) {
      writer.writePackedInt32(1, msg.eventIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.eventIds.push(...reader.readPackedInt32());
          } else {
            msg.eventIds.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessAddRuleForPersonPayload = {
  /**
   * Serializes AccessAddRuleForPersonPayload to protobuf.
   */
  encode: function(msg) {
    return AccessAddRuleForPersonPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessAddRuleForPersonPayload from protobuf.
   */
  decode: function(bytes) {
    return AccessAddRuleForPersonPayload._readMessage(
      AccessAddRuleForPersonPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessAddRuleForPersonPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleName: "",
      ruleValue: 0,
      personId: 0,
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ruleName) {
      writer.writeString(1, msg.ruleName);
    }
    if (msg.ruleValue) {
      writer.writeInt32(2, msg.ruleValue);
    }
    if (msg.personId) {
      writer.writeInt32(3, msg.personId);
    }
    if (msg.eventId) {
      writer.writeInt32(4, msg.eventId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ruleName = reader.readString();
          break;
        }
        case 2: {
          msg.ruleValue = reader.readInt32();
          break;
        }
        case 3: {
          msg.personId = reader.readInt32();
          break;
        }
        case 4: {
          msg.eventId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessAddRuleForPersonResponse = {
  /**
   * Serializes AccessAddRuleForPersonResponse to protobuf.
   */
  encode: function(msg) {
    return AccessAddRuleForPersonResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessAddRuleForPersonResponse from protobuf.
   */
  decode: function(bytes) {
    return AccessAddRuleForPersonResponse._readMessage(
      AccessAddRuleForPersonResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessAddRuleForPersonResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ruleId) {
      writer.writeInt32(1, msg.ruleId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ruleId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const AccessDeleteRuleForPersonPayload = {
  /**
   * Serializes AccessDeleteRuleForPersonPayload to protobuf.
   */
  encode: function(msg) {
    return AccessDeleteRuleForPersonPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes AccessDeleteRuleForPersonPayload from protobuf.
   */
  decode: function(bytes) {
    return AccessDeleteRuleForPersonPayload._readMessage(
      AccessDeleteRuleForPersonPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes AccessDeleteRuleForPersonPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ruleId) {
      writer.writeInt32(1, msg.ruleId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ruleId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsCreateAccountPayload = {
  /**
   * Serializes PersonsCreateAccountPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsCreateAccountPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsCreateAccountPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsCreateAccountPayload._readMessage(
      PersonsCreateAccountPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsCreateAccountPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      password: "",
      title: "",
      city: "",
      phone: "",
      tenhouId: "",
      country: "",
      roninId: void 0,
      nickname: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.email) {
      writer.writeString(1, msg.email);
    }
    if (msg.password) {
      writer.writeString(2, msg.password);
    }
    if (msg.title) {
      writer.writeString(3, msg.title);
    }
    if (msg.city) {
      writer.writeString(4, msg.city);
    }
    if (msg.phone) {
      writer.writeString(5, msg.phone);
    }
    if (msg.tenhouId) {
      writer.writeString(6, msg.tenhouId);
    }
    if (msg.country) {
      writer.writeString(7, msg.country);
    }
    if (msg.roninId != void 0) {
      writer.writeString(8, msg.roninId);
    }
    if (msg.nickname != void 0) {
      writer.writeString(9, msg.nickname);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.email = reader.readString();
          break;
        }
        case 2: {
          msg.password = reader.readString();
          break;
        }
        case 3: {
          msg.title = reader.readString();
          break;
        }
        case 4: {
          msg.city = reader.readString();
          break;
        }
        case 5: {
          msg.phone = reader.readString();
          break;
        }
        case 6: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 7: {
          msg.country = reader.readString();
          break;
        }
        case 8: {
          msg.roninId = reader.readString();
          break;
        }
        case 9: {
          msg.nickname = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsCreateAccountResponse = {
  /**
   * Serializes PersonsCreateAccountResponse to protobuf.
   */
  encode: function(msg) {
    return PersonsCreateAccountResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsCreateAccountResponse from protobuf.
   */
  decode: function(bytes) {
    return PersonsCreateAccountResponse._readMessage(
      PersonsCreateAccountResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsCreateAccountResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsUpdatePersonalInfoPayload = {
  /**
   * Serializes PersonsUpdatePersonalInfoPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsUpdatePersonalInfoPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsUpdatePersonalInfoPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsUpdatePersonalInfoPayload._readMessage(
      PersonsUpdatePersonalInfoPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsUpdatePersonalInfoPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      country: "",
      city: "",
      email: "",
      phone: "",
      tenhouId: "",
      hasAvatar: false,
      avatarData: "",
      msNickname: void 0,
      msFriendId: void 0,
      msAccountId: void 0,
      roninId: void 0,
      nickname: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.title) {
      writer.writeString(2, msg.title);
    }
    if (msg.country) {
      writer.writeString(3, msg.country);
    }
    if (msg.city) {
      writer.writeString(4, msg.city);
    }
    if (msg.email) {
      writer.writeString(5, msg.email);
    }
    if (msg.phone) {
      writer.writeString(6, msg.phone);
    }
    if (msg.tenhouId) {
      writer.writeString(7, msg.tenhouId);
    }
    if (msg.hasAvatar) {
      writer.writeBool(8, msg.hasAvatar);
    }
    if (msg.avatarData) {
      writer.writeString(9, msg.avatarData);
    }
    if (msg.msNickname != void 0) {
      writer.writeString(10, msg.msNickname);
    }
    if (msg.msFriendId != void 0) {
      writer.writeInt32(11, msg.msFriendId);
    }
    if (msg.msAccountId != void 0) {
      writer.writeInt32(12, msg.msAccountId);
    }
    if (msg.roninId != void 0) {
      writer.writeString(13, msg.roninId);
    }
    if (msg.nickname != void 0) {
      writer.writeString(14, msg.nickname);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.title = reader.readString();
          break;
        }
        case 3: {
          msg.country = reader.readString();
          break;
        }
        case 4: {
          msg.city = reader.readString();
          break;
        }
        case 5: {
          msg.email = reader.readString();
          break;
        }
        case 6: {
          msg.phone = reader.readString();
          break;
        }
        case 7: {
          msg.tenhouId = reader.readString();
          break;
        }
        case 8: {
          msg.hasAvatar = reader.readBool();
          break;
        }
        case 9: {
          msg.avatarData = reader.readString();
          break;
        }
        case 10: {
          msg.msNickname = reader.readString();
          break;
        }
        case 11: {
          msg.msFriendId = reader.readInt32();
          break;
        }
        case 12: {
          msg.msAccountId = reader.readInt32();
          break;
        }
        case 13: {
          msg.roninId = reader.readString();
          break;
        }
        case 14: {
          msg.nickname = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsGetPersonalInfoPayload = {
  /**
   * Serializes PersonsGetPersonalInfoPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsGetPersonalInfoPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsGetPersonalInfoPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsGetPersonalInfoPayload._readMessage(
      PersonsGetPersonalInfoPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsGetPersonalInfoPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ids?.length) {
      writer.writePackedInt32(1, msg.ids);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.ids.push(...reader.readPackedInt32());
          } else {
            msg.ids.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsGetPersonalInfoResponse = {
  /**
   * Serializes PersonsGetPersonalInfoResponse to protobuf.
   */
  encode: function(msg) {
    return PersonsGetPersonalInfoResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsGetPersonalInfoResponse from protobuf.
   */
  decode: function(bytes) {
    return PersonsGetPersonalInfoResponse._readMessage(
      PersonsGetPersonalInfoResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsGetPersonalInfoResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.people?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.people,
        protoAtoms.PersonEx._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.PersonEx.initialize();
          reader.readMessage(m, protoAtoms.PersonEx._readMessage);
          msg.people.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsFindByTenhouIdsPayload = {
  /**
   * Serializes PersonsFindByTenhouIdsPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsFindByTenhouIdsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsFindByTenhouIdsPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsFindByTenhouIdsPayload._readMessage(
      PersonsFindByTenhouIdsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsFindByTenhouIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ids?.length) {
      writer.writeRepeatedString(1, msg.ids);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ids.push(reader.readString());
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsFindByRoninIdsPayload = {
  /**
   * Serializes PersonsFindByRoninIdsPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsFindByRoninIdsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsFindByRoninIdsPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsFindByRoninIdsPayload._readMessage(
      PersonsFindByRoninIdsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsFindByRoninIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ids?.length) {
      writer.writeRepeatedString(1, msg.ids);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.ids.push(reader.readString());
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsFindByMajsoulIdsPayload = {
  /**
   * Serializes PersonsFindByMajsoulIdsPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsFindByMajsoulIdsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsFindByMajsoulIdsPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsFindByMajsoulIdsPayload._readMessage(
      PersonsFindByMajsoulIdsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsFindByMajsoulIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ids?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.ids,
        protoAtoms.MajsoulSearchEx._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.MajsoulSearchEx.initialize();
          reader.readMessage(m, protoAtoms.MajsoulSearchEx._readMessage);
          msg.ids.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsFindByTenhouIdsResponse = {
  /**
   * Serializes PersonsFindByTenhouIdsResponse to protobuf.
   */
  encode: function(msg) {
    return PersonsFindByTenhouIdsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsFindByTenhouIdsResponse from protobuf.
   */
  decode: function(bytes) {
    return PersonsFindByTenhouIdsResponse._readMessage(
      PersonsFindByTenhouIdsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsFindByTenhouIdsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.people?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.people,
        protoAtoms.PersonEx._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.PersonEx.initialize();
          reader.readMessage(m, protoAtoms.PersonEx._readMessage);
          msg.people.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsFindByTitlePayload = {
  /**
   * Serializes PersonsFindByTitlePayload to protobuf.
   */
  encode: function(msg) {
    return PersonsFindByTitlePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsFindByTitlePayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsFindByTitlePayload._readMessage(
      PersonsFindByTitlePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsFindByTitlePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      query: "",
      includeCodeAccounts: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.query) {
      writer.writeString(1, msg.query);
    }
    if (msg.includeCodeAccounts != void 0) {
      writer.writeBool(2, msg.includeCodeAccounts);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.query = reader.readString();
          break;
        }
        case 2: {
          msg.includeCodeAccounts = reader.readBool();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsFindByTitleResponse = {
  /**
   * Serializes PersonsFindByTitleResponse to protobuf.
   */
  encode: function(msg) {
    return PersonsFindByTitleResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsFindByTitleResponse from protobuf.
   */
  decode: function(bytes) {
    return PersonsFindByTitleResponse._readMessage(
      PersonsFindByTitleResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsFindByTitleResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.people?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.people,
        protoAtoms.Person._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.Person.initialize();
          reader.readMessage(m, protoAtoms.Person._readMessage);
          msg.people.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const DepersonalizePayload = {
  /**
   * Serializes DepersonalizePayload to protobuf.
   */
  encode: function(_msg) {
    return new Uint8Array();
  },
  /**
   * Deserializes DepersonalizePayload from protobuf.
   */
  decode: function(_bytes) {
    return {};
  },
  /**
   * Initializes DepersonalizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg, writer) {
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(_msg, _reader) {
    return _msg;
  }
};
export const PersonsGetMajsoulNicknamesPayload = {
  /**
   * Serializes PersonsGetMajsoulNicknamesPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsGetMajsoulNicknamesPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsGetMajsoulNicknamesPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsGetMajsoulNicknamesPayload._readMessage(
      PersonsGetMajsoulNicknamesPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsGetMajsoulNicknamesPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.ids?.length) {
      writer.writePackedInt32(1, msg.ids);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          if (reader.isDelimited()) {
            msg.ids.push(...reader.readPackedInt32());
          } else {
            msg.ids.push(reader.readInt32());
          }
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsGetMajsoulNicknamesResponse = {
  /**
   * Serializes PersonsGetMajsoulNicknamesResponse to protobuf.
   */
  encode: function(msg) {
    return PersonsGetMajsoulNicknamesResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsGetMajsoulNicknamesResponse from protobuf.
   */
  decode: function(bytes) {
    return PersonsGetMajsoulNicknamesResponse._readMessage(
      PersonsGetMajsoulNicknamesResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsGetMajsoulNicknamesResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      mapping: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.mapping?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.mapping,
        protoAtoms.MajsoulPersonMapping._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = protoAtoms.MajsoulPersonMapping.initialize();
          reader.readMessage(m, protoAtoms.MajsoulPersonMapping._readMessage);
          msg.mapping.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsGetNotificationsSettingsPayload = {
  /**
   * Serializes PersonsGetNotificationsSettingsPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsGetNotificationsSettingsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsGetNotificationsSettingsPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsGetNotificationsSettingsPayload._readMessage(
      PersonsGetNotificationsSettingsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsGetNotificationsSettingsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsGetNotificationsSettingsResponse = {
  /**
   * Serializes PersonsGetNotificationsSettingsResponse to protobuf.
   */
  encode: function(msg) {
    return PersonsGetNotificationsSettingsResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsGetNotificationsSettingsResponse from protobuf.
   */
  decode: function(bytes) {
    return PersonsGetNotificationsSettingsResponse._readMessage(
      PersonsGetNotificationsSettingsResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsGetNotificationsSettingsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      telegramId: "",
      notifications: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.telegramId) {
      writer.writeString(1, msg.telegramId);
    }
    if (msg.notifications) {
      writer.writeString(2, msg.notifications);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.telegramId = reader.readString();
          break;
        }
        case 2: {
          msg.notifications = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const PersonsSetNotificationsSettingsPayload = {
  /**
   * Serializes PersonsSetNotificationsSettingsPayload to protobuf.
   */
  encode: function(msg) {
    return PersonsSetNotificationsSettingsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes PersonsSetNotificationsSettingsPayload from protobuf.
   */
  decode: function(bytes) {
    return PersonsSetNotificationsSettingsPayload._readMessage(
      PersonsSetNotificationsSettingsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes PersonsSetNotificationsSettingsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      telegramId: "",
      notifications: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.personId) {
      writer.writeInt32(1, msg.personId);
    }
    if (msg.telegramId) {
      writer.writeString(2, msg.telegramId);
    }
    if (msg.notifications) {
      writer.writeString(3, msg.notifications);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.personId = reader.readInt32();
          break;
        }
        case 2: {
          msg.telegramId = reader.readString();
          break;
        }
        case 3: {
          msg.notifications = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineShopItem = {
  /**
   * Serializes OnlineShopItem to protobuf.
   */
  encode: function(msg) {
    return OnlineShopItem._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineShopItem from protobuf.
   */
  decode: function(bytes) {
    return OnlineShopItem._readMessage(
      OnlineShopItem.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineShopItem with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      kind: "",
      price: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeString(1, msg.id);
    }
    if (msg.kind) {
      writer.writeString(2, msg.kind);
    }
    if (msg.price) {
      writer.writeUint32(3, msg.price);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readString();
          break;
        }
        case 2: {
          msg.kind = reader.readString();
          break;
        }
        case 3: {
          msg.price = reader.readUint32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineShopCollection = {
  /**
   * Serializes OnlineShopCollection to protobuf.
   */
  encode: function(msg) {
    return OnlineShopCollection._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineShopCollection from protobuf.
   */
  decode: function(bytes) {
    return OnlineShopCollection._readMessage(
      OnlineShopCollection.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineShopCollection with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      items: [],
      ownedItemIds: [],
      selectedItemIds: [],
      gems: 0,
      magicToolOffers: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.items?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.items,
        OnlineShopItem._writeMessage
      );
    }
    if (msg.ownedItemIds?.length) {
      writer.writeRepeatedString(2, msg.ownedItemIds);
    }
    if (msg.selectedItemIds?.length) {
      writer.writeRepeatedString(3, msg.selectedItemIds);
    }
    if (msg.gems) {
      writer.writeUint32(4, msg.gems);
    }
    if (msg.magicToolOffers?.length) {
      writer.writeRepeatedMessage(
        5,
        msg.magicToolOffers,
        OnlineMagicToolOffer._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlineShopItem.initialize();
          reader.readMessage(m, OnlineShopItem._readMessage);
          msg.items.push(m);
          break;
        }
        case 2: {
          msg.ownedItemIds.push(reader.readString());
          break;
        }
        case 3: {
          msg.selectedItemIds.push(reader.readString());
          break;
        }
        case 4: {
          msg.gems = reader.readUint32();
          break;
        }
        case 5: {
          const m = OnlineMagicToolOffer.initialize();
          reader.readMessage(m, OnlineMagicToolOffer._readMessage);
          msg.magicToolOffers.push(m);
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMagicToolOffer = {
  /**
   * Serializes OnlineMagicToolOffer to protobuf.
   */
  encode: function(msg) {
    return OnlineMagicToolOffer._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMagicToolOffer from protobuf.
   */
  decode: function(bytes) {
    return OnlineMagicToolOffer._readMessage(
      OnlineMagicToolOffer.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMagicToolOffer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      price: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeString(1, msg.id);
    }
    if (msg.price) {
      writer.writeUint32(2, msg.price);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readString();
          break;
        }
        case 2: {
          msg.price = reader.readUint32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const BuyOnlineMagicToolPayload = {
  /**
   * Serializes BuyOnlineMagicToolPayload to protobuf.
   */
  encode: function(msg) {
    return BuyOnlineMagicToolPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes BuyOnlineMagicToolPayload from protobuf.
   */
  decode: function(bytes) {
    return BuyOnlineMagicToolPayload._readMessage(
      BuyOnlineMagicToolPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes BuyOnlineMagicToolPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      itemId: "",
      requestId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.itemId) {
      writer.writeString(1, msg.itemId);
    }
    if (msg.requestId) {
      writer.writeString(2, msg.requestId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.itemId = reader.readString();
          break;
        }
        case 2: {
          msg.requestId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMagicToolResult = {
  /**
   * Serializes OnlineMagicToolResult to protobuf.
   */
  encode: function(msg) {
    return OnlineMagicToolResult._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMagicToolResult from protobuf.
   */
  decode: function(bytes) {
    return OnlineMagicToolResult._readMessage(
      OnlineMagicToolResult.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMagicToolResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      account: OnlineAccount.initialize(),
      collection: OnlineCharacterCollection.initialize(),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.account) {
      writer.writeMessage(1, msg.account, OnlineAccount._writeMessage);
    }
    if (msg.collection) {
      writer.writeMessage(
        2,
        msg.collection,
        OnlineCharacterCollection._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          reader.readMessage(msg.account, OnlineAccount._readMessage);
          break;
        }
        case 2: {
          reader.readMessage(
            msg.collection,
            OnlineCharacterCollection._readMessage
          );
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const BuyOnlineShopItemPayload = {
  /**
   * Serializes BuyOnlineShopItemPayload to protobuf.
   */
  encode: function(msg) {
    return BuyOnlineShopItemPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes BuyOnlineShopItemPayload from protobuf.
   */
  decode: function(bytes) {
    return BuyOnlineShopItemPayload._readMessage(
      BuyOnlineShopItemPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes BuyOnlineShopItemPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      itemId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.itemId) {
      writer.writeString(1, msg.itemId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.itemId = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SelectOnlineShopItemsPayload = {
  /**
   * Serializes SelectOnlineShopItemsPayload to protobuf.
   */
  encode: function(msg) {
    return SelectOnlineShopItemsPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SelectOnlineShopItemsPayload from protobuf.
   */
  decode: function(bytes) {
    return SelectOnlineShopItemsPayload._readMessage(
      SelectOnlineShopItemsPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SelectOnlineShopItemsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      kind: "",
      itemIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.kind) {
      writer.writeString(1, msg.kind);
    }
    if (msg.itemIds?.length) {
      writer.writeRepeatedString(2, msg.itemIds);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.kind = reader.readString();
          break;
        }
        case 2: {
          msg.itemIds.push(reader.readString());
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const DeliverTournamentPrizePayload = {
  /**
   * Serializes DeliverTournamentPrizePayload to protobuf.
   */
  encode: function(msg) {
    return DeliverTournamentPrizePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes DeliverTournamentPrizePayload from protobuf.
   */
  decode: function(bytes) {
    return DeliverTournamentPrizePayload._readMessage(
      DeliverTournamentPrizePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes DeliverTournamentPrizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      place: 0,
      personId: 0,
      eventTitle: "",
      resources: OnlineMessageResources.initialize(),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.eventId) {
      writer.writeInt32(1, msg.eventId);
    }
    if (msg.place) {
      writer.writeInt32(2, msg.place);
    }
    if (msg.personId) {
      writer.writeInt32(3, msg.personId);
    }
    if (msg.eventTitle) {
      writer.writeString(4, msg.eventTitle);
    }
    if (msg.resources) {
      writer.writeMessage(
        5,
        msg.resources,
        OnlineMessageResources._writeMessage
      );
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.eventId = reader.readInt32();
          break;
        }
        case 2: {
          msg.place = reader.readInt32();
          break;
        }
        case 3: {
          msg.personId = reader.readInt32();
          break;
        }
        case 4: {
          msg.eventTitle = reader.readString();
          break;
        }
        case 5: {
          reader.readMessage(
            msg.resources,
            OnlineMessageResources._readMessage
          );
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMessageResources = {
  /**
   * Serializes OnlineMessageResources to protobuf.
   */
  encode: function(msg) {
    return OnlineMessageResources._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMessageResources from protobuf.
   */
  decode: function(bytes) {
    return OnlineMessageResources._readMessage(
      OnlineMessageResources.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMessageResources with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      coins: 0,
      gems: 0,
      silverTickets: 0,
      goldTickets: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.coins) {
      writer.writeUint32(1, msg.coins);
    }
    if (msg.gems) {
      writer.writeUint32(2, msg.gems);
    }
    if (msg.silverTickets) {
      writer.writeUint32(3, msg.silverTickets);
    }
    if (msg.goldTickets) {
      writer.writeUint32(4, msg.goldTickets);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.coins = reader.readUint32();
          break;
        }
        case 2: {
          msg.gems = reader.readUint32();
          break;
        }
        case 3: {
          msg.silverTickets = reader.readUint32();
          break;
        }
        case 4: {
          msg.goldTickets = reader.readUint32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMessage = {
  /**
   * Serializes OnlineMessage to protobuf.
   */
  encode: function(msg) {
    return OnlineMessage._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMessage from protobuf.
   */
  decode: function(bytes) {
    return OnlineMessage._readMessage(
      OnlineMessage.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMessage with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      subject: "",
      body: "",
      sentAt: "",
      resources: OnlineMessageResources.initialize(),
      read: false,
      claimed: false,
      recipientCount: 0,
      preview: "",
      expiresAt: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.id) {
      writer.writeInt32(1, msg.id);
    }
    if (msg.subject) {
      writer.writeString(2, msg.subject);
    }
    if (msg.body) {
      writer.writeString(3, msg.body);
    }
    if (msg.sentAt) {
      writer.writeString(4, msg.sentAt);
    }
    if (msg.resources) {
      writer.writeMessage(
        5,
        msg.resources,
        OnlineMessageResources._writeMessage
      );
    }
    if (msg.read) {
      writer.writeBool(6, msg.read);
    }
    if (msg.claimed) {
      writer.writeBool(7, msg.claimed);
    }
    if (msg.recipientCount) {
      writer.writeUint32(8, msg.recipientCount);
    }
    if (msg.preview) {
      writer.writeString(9, msg.preview);
    }
    if (msg.expiresAt) {
      writer.writeString(10, msg.expiresAt);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.id = reader.readInt32();
          break;
        }
        case 2: {
          msg.subject = reader.readString();
          break;
        }
        case 3: {
          msg.body = reader.readString();
          break;
        }
        case 4: {
          msg.sentAt = reader.readString();
          break;
        }
        case 5: {
          reader.readMessage(
            msg.resources,
            OnlineMessageResources._readMessage
          );
          break;
        }
        case 6: {
          msg.read = reader.readBool();
          break;
        }
        case 7: {
          msg.claimed = reader.readBool();
          break;
        }
        case 8: {
          msg.recipientCount = reader.readUint32();
          break;
        }
        case 9: {
          msg.preview = reader.readString();
          break;
        }
        case 10: {
          msg.expiresAt = reader.readString();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMessageRequest = {
  /**
   * Serializes OnlineMessageRequest to protobuf.
   */
  encode: function(msg) {
    return OnlineMessageRequest._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMessageRequest from protobuf.
   */
  decode: function(bytes) {
    return OnlineMessageRequest._readMessage(
      OnlineMessageRequest.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMessageRequest with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      messageId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.messageId) {
      writer.writeInt32(1, msg.messageId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.messageId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMessagesPayload = {
  /**
   * Serializes OnlineMessagesPayload to protobuf.
   */
  encode: function(msg) {
    return OnlineMessagesPayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMessagesPayload from protobuf.
   */
  decode: function(bytes) {
    return OnlineMessagesPayload._readMessage(
      OnlineMessagesPayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMessagesPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      beforeId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.beforeId) {
      writer.writeInt32(1, msg.beforeId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.beforeId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineMessagesResponse = {
  /**
   * Serializes OnlineMessagesResponse to protobuf.
   */
  encode: function(msg) {
    return OnlineMessagesResponse._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineMessagesResponse from protobuf.
   */
  decode: function(bytes) {
    return OnlineMessagesResponse._readMessage(
      OnlineMessagesResponse.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineMessagesResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      messages: [],
      nextBeforeId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.messages?.length) {
      writer.writeRepeatedMessage(
        1,
        msg.messages,
        OnlineMessage._writeMessage
      );
    }
    if (msg.nextBeforeId) {
      writer.writeInt32(2, msg.nextBeforeId);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          const m = OnlineMessage.initialize();
          reader.readMessage(m, OnlineMessage._readMessage);
          msg.messages.push(m);
          break;
        }
        case 2: {
          msg.nextBeforeId = reader.readInt32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineUnreadCount = {
  /**
   * Serializes OnlineUnreadCount to protobuf.
   */
  encode: function(msg) {
    return OnlineUnreadCount._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes OnlineUnreadCount from protobuf.
   */
  decode: function(bytes) {
    return OnlineUnreadCount._readMessage(
      OnlineUnreadCount.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes OnlineUnreadCount with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.count) {
      writer.writeUint32(1, msg.count);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.count = reader.readUint32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const SendOnlineMessagePayload = {
  /**
   * Serializes SendOnlineMessagePayload to protobuf.
   */
  encode: function(msg) {
    return SendOnlineMessagePayload._writeMessage(
      msg,
      new protoscript.BinaryWriter()
    ).getResultBuffer();
  },
  /**
   * Deserializes SendOnlineMessagePayload from protobuf.
   */
  decode: function(bytes) {
    return SendOnlineMessagePayload._readMessage(
      SendOnlineMessagePayload.initialize(),
      new protoscript.BinaryReader(bytes)
    );
  },
  /**
   * Initializes SendOnlineMessagePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      requestId: "",
      subject: "",
      body: "",
      resources: OnlineMessageResources.initialize(),
      expiresInDays: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg, writer) {
    if (msg.requestId) {
      writer.writeString(1, msg.requestId);
    }
    if (msg.subject) {
      writer.writeString(2, msg.subject);
    }
    if (msg.body) {
      writer.writeString(3, msg.body);
    }
    if (msg.resources) {
      writer.writeMessage(
        4,
        msg.resources,
        OnlineMessageResources._writeMessage
      );
    }
    if (msg.expiresInDays) {
      writer.writeUint32(5, msg.expiresInDays);
    }
    return writer;
  },
  /**
   * @private
   */
  _readMessage: function(msg, reader) {
    while (reader.nextField()) {
      const field = reader.getFieldNumber();
      switch (field) {
        case 1: {
          msg.requestId = reader.readString();
          break;
        }
        case 2: {
          msg.subject = reader.readString();
          break;
        }
        case 3: {
          msg.body = reader.readString();
          break;
        }
        case 4: {
          reader.readMessage(
            msg.resources,
            OnlineMessageResources._readMessage
          );
          break;
        }
        case 5: {
          msg.expiresInDays = reader.readUint32();
          break;
        }
        default: {
          reader.skipField();
          break;
        }
      }
    }
    return msg;
  }
};
export const OnlineRankJSON = {
  NOVICE: "NOVICE",
  ROOKIE: "ROOKIE",
  ADVANCED: "ADVANCED",
  EXPERT: "EXPERT",
  MASTER: "MASTER",
  GRANDMASTER: "GRANDMASTER",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "NOVICE";
      }
      case 1: {
        return "ROOKIE";
      }
      case 2: {
        return "ADVANCED";
      }
      case 3: {
        return "EXPERT";
      }
      case 4: {
        return "MASTER";
      }
      case 5: {
        return "GRANDMASTER";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "NOVICE": {
        return 0;
      }
      case "ROOKIE": {
        return 1;
      }
      case "ADVANCED": {
        return 2;
      }
      case "EXPERT": {
        return 3;
      }
      case "MASTER": {
        return 4;
      }
      case "GRANDMASTER": {
        return 5;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const OnlineTicketTypeJSON = {
  SILVER: "SILVER",
  GOLD: "GOLD",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "SILVER";
      }
      case 1: {
        return "GOLD";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "SILVER": {
        return 0;
      }
      case "GOLD": {
        return 1;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const OnlineChallengeStatusJSON = {
  OFFERED: "OFFERED",
  PLAYING: "PLAYING",
  WON: "WON",
  LOST: "LOST",
  DECLINED: "DECLINED",
  /**
   * @private
   */
  _fromInt: function(i) {
    switch (i) {
      case 0: {
        return "OFFERED";
      }
      case 1: {
        return "PLAYING";
      }
      case 2: {
        return "WON";
      }
      case 3: {
        return "LOST";
      }
      case 4: {
        return "DECLINED";
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  },
  /**
   * @private
   */
  _toInt: function(i) {
    switch (i) {
      case "OFFERED": {
        return 0;
      }
      case "PLAYING": {
        return 1;
      }
      case "WON": {
        return 2;
      }
      case "LOST": {
        return 3;
      }
      case "DECLINED": {
        return 4;
      }
      // unknown values are preserved as numbers. this occurs when new enum values are introduced and the generated code is out of date.
      default: {
        return i;
      }
    }
  }
};
export const AccountStatisticsPayloadJSON = {
  /**
   * Serializes AccountStatisticsPayload to JSON.
   */
  encode: function(_msg) {
    return "{}";
  },
  /**
   * Deserializes AccountStatisticsPayload from JSON.
   */
  decode: function(_json) {
    return {};
  },
  /**
   * Initializes AccountStatisticsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg) {
    return {};
  },
  /**
   * @private
   */
  _readMessage: function(msg, _json) {
    return msg;
  }
};
export const AccountStatisticsResponseJSON = {
  /**
   * Serializes AccountStatisticsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AccountStatisticsResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes AccountStatisticsResponse from JSON.
   */
  decode: function(json) {
    return AccountStatisticsResponseJSON._readMessage(
      AccountStatisticsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccountStatisticsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      totalAccounts: 0,
      activeAccounts: 0,
      activeSince: "",
      generatedAt: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.totalAccounts) {
      json["totalAccounts"] = msg.totalAccounts;
    }
    if (msg.activeAccounts) {
      json["activeAccounts"] = msg.activeAccounts;
    }
    if (msg.activeSince) {
      json["activeSince"] = msg.activeSince;
    }
    if (msg.generatedAt) {
      json["generatedAt"] = msg.generatedAt;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _totalAccounts_ = json["totalAccounts"] ?? json["total_accounts"];
    if (_totalAccounts_) {
      msg.totalAccounts = protoscript.parseNumber(_totalAccounts_);
    }
    const _activeAccounts_ = json["activeAccounts"] ?? json["active_accounts"];
    if (_activeAccounts_) {
      msg.activeAccounts = protoscript.parseNumber(_activeAccounts_);
    }
    const _activeSince_ = json["activeSince"] ?? json["active_since"];
    if (_activeSince_) {
      msg.activeSince = _activeSince_;
    }
    const _generatedAt_ = json["generatedAt"] ?? json["generated_at"];
    if (_generatedAt_) {
      msg.generatedAt = _generatedAt_;
    }
    return msg;
  }
};
export const OnlineRatingJSON = {
  /**
   * Serializes OnlineRating to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineRatingJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineRating from JSON.
   */
  decode: function(json) {
    return OnlineRatingJSON._readMessage(
      OnlineRatingJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineRating with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      rating: 0,
      rank: OnlineRank._fromInt(0),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.rating) {
      json["rating"] = msg.rating;
    }
    if (msg.rank && OnlineRankJSON._toInt(msg.rank)) {
      json["rank"] = msg.rank;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _rating_ = json["rating"];
    if (_rating_) {
      msg.rating = protoscript.parseDouble(_rating_);
    }
    const _rank_ = json["rank"];
    if (_rank_) {
      msg.rank = OnlineRank._fromInt(_rank_);
    }
    return msg;
  }
};
export const GetOnlineRatingsPayloadJSON = {
  /**
   * Serializes GetOnlineRatingsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GetOnlineRatingsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes GetOnlineRatingsPayload from JSON.
   */
  decode: function(json) {
    return GetOnlineRatingsPayloadJSON._readMessage(
      GetOnlineRatingsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GetOnlineRatingsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personIds?.length) {
      json["personIds"] = msg.personIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personIds_ = json["personIds"] ?? json["person_ids"];
    if (_personIds_) {
      msg.personIds = _personIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const GetOnlineRatingsResponseJSON = {
  /**
   * Serializes GetOnlineRatingsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GetOnlineRatingsResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes GetOnlineRatingsResponse from JSON.
   */
  decode: function(json) {
    return GetOnlineRatingsResponseJSON._readMessage(
      GetOnlineRatingsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GetOnlineRatingsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ratings: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ratings?.length) {
      json["ratings"] = msg.ratings.map(OnlineRatingJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ratings_ = json["ratings"];
    if (_ratings_) {
      for (const item of _ratings_) {
        const m = OnlineRatingJSON.initialize();
        OnlineRatingJSON._readMessage(m, item);
        msg.ratings.push(m);
      }
    }
    return msg;
  }
};
export const UpdateOnlineNicknamePayloadJSON = {
  /**
   * Serializes UpdateOnlineNicknamePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(UpdateOnlineNicknamePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes UpdateOnlineNicknamePayload from JSON.
   */
  decode: function(json) {
    return UpdateOnlineNicknamePayloadJSON._readMessage(
      UpdateOnlineNicknamePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes UpdateOnlineNicknamePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      nickname: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.nickname) {
      json["nickname"] = msg.nickname;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    return msg;
  }
};
export const OnlineAccountPayloadJSON = {
  /**
   * Serializes OnlineAccountPayload to JSON.
   */
  encode: function(_msg) {
    return "{}";
  },
  /**
   * Deserializes OnlineAccountPayload from JSON.
   */
  decode: function(_json) {
    return {};
  },
  /**
   * Initializes OnlineAccountPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg) {
    return {};
  },
  /**
   * @private
   */
  _readMessage: function(msg, _json) {
    return msg;
  }
};
export const OnlineAccountJSON = {
  /**
   * Serializes OnlineAccount to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineAccountJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineAccount from JSON.
   */
  decode: function(json) {
    return OnlineAccountJSON._readMessage(
      OnlineAccountJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineAccount with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      rating: OnlineRatingJSON.initialize(),
      coins: 0,
      nextCoinRefillAt: 0,
      canRefillCoins: false,
      silverTickets: 0,
      goldTickets: 0,
      welcomeCompleted: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.rating) {
      const _rating_ = OnlineRatingJSON._writeMessage(msg.rating);
      if (Object.keys(_rating_).length > 0) {
        json["rating"] = _rating_;
      }
    }
    if (msg.coins) {
      json["coins"] = msg.coins;
    }
    if (msg.nextCoinRefillAt) {
      json["nextCoinRefillAt"] = msg.nextCoinRefillAt;
    }
    if (msg.canRefillCoins) {
      json["canRefillCoins"] = msg.canRefillCoins;
    }
    if (msg.silverTickets) {
      json["silverTickets"] = msg.silverTickets;
    }
    if (msg.goldTickets) {
      json["goldTickets"] = msg.goldTickets;
    }
    if (msg.welcomeCompleted) {
      json["welcomeCompleted"] = msg.welcomeCompleted;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _rating_ = json["rating"];
    if (_rating_) {
      OnlineRatingJSON._readMessage(msg.rating, _rating_);
    }
    const _coins_ = json["coins"];
    if (_coins_) {
      msg.coins = protoscript.parseNumber(_coins_);
    }
    const _nextCoinRefillAt_ = json["nextCoinRefillAt"] ?? json["next_coin_refill_at"];
    if (_nextCoinRefillAt_) {
      msg.nextCoinRefillAt = protoscript.parseDouble(_nextCoinRefillAt_);
    }
    const _canRefillCoins_ = json["canRefillCoins"] ?? json["can_refill_coins"];
    if (_canRefillCoins_) {
      msg.canRefillCoins = _canRefillCoins_;
    }
    const _silverTickets_ = json["silverTickets"] ?? json["silver_tickets"];
    if (_silverTickets_) {
      msg.silverTickets = protoscript.parseNumber(_silverTickets_);
    }
    const _goldTickets_ = json["goldTickets"] ?? json["gold_tickets"];
    if (_goldTickets_) {
      msg.goldTickets = protoscript.parseNumber(_goldTickets_);
    }
    const _welcomeCompleted_ = json["welcomeCompleted"] ?? json["welcome_completed"];
    if (_welcomeCompleted_) {
      msg.welcomeCompleted = _welcomeCompleted_;
    }
    return msg;
  }
};
export const OnlineCharacterJSON = {
  /**
   * Serializes OnlineCharacter to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineCharacterJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineCharacter from JSON.
   */
  decode: function(json) {
    return OnlineCharacterJSON._readMessage(
      OnlineCharacterJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineCharacter with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = _id_;
    }
    return msg;
  }
};
export const OnlineTicketOfferJSON = {
  /**
   * Serializes OnlineTicketOffer to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineTicketOfferJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineTicketOffer from JSON.
   */
  decode: function(json) {
    return OnlineTicketOfferJSON._readMessage(
      OnlineTicketOfferJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineTicketOffer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      type: OnlineTicketType._fromInt(0),
      price: 0,
      successPercent: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.type && OnlineTicketTypeJSON._toInt(msg.type)) {
      json["type"] = msg.type;
    }
    if (msg.price) {
      json["price"] = msg.price;
    }
    if (msg.successPercent) {
      json["successPercent"] = msg.successPercent;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _type_ = json["type"];
    if (_type_) {
      msg.type = OnlineTicketType._fromInt(_type_);
    }
    const _price_ = json["price"];
    if (_price_) {
      msg.price = protoscript.parseNumber(_price_);
    }
    const _successPercent_ = json["successPercent"] ?? json["success_percent"];
    if (_successPercent_) {
      msg.successPercent = protoscript.parseNumber(_successPercent_);
    }
    return msg;
  }
};
export const OnlineCharacterCollectionJSON = {
  /**
   * Serializes OnlineCharacterCollection to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineCharacterCollectionJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineCharacterCollection from JSON.
   */
  decode: function(json) {
    return OnlineCharacterCollectionJSON._readMessage(
      OnlineCharacterCollectionJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineCharacterCollection with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characters: [],
      ownedCharacterIds: [],
      selectedCharacterId: "",
      ticketOffers: [],
      gems: 0,
      outfitPrice: 0,
      unlockedBondCharacterIds: [],
      activeBondCharacterIds: [],
      outfitProgress: [],
      characterChallenge: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.characters?.length) {
      json["characters"] = msg.characters.map(
        OnlineCharacterJSON._writeMessage
      );
    }
    if (msg.ownedCharacterIds?.length) {
      json["ownedCharacterIds"] = msg.ownedCharacterIds;
    }
    if (msg.selectedCharacterId) {
      json["selectedCharacterId"] = msg.selectedCharacterId;
    }
    if (msg.ticketOffers?.length) {
      json["ticketOffers"] = msg.ticketOffers.map(
        OnlineTicketOfferJSON._writeMessage
      );
    }
    if (msg.gems) {
      json["gems"] = msg.gems;
    }
    if (msg.outfitPrice) {
      json["outfitPrice"] = msg.outfitPrice;
    }
    if (msg.unlockedBondCharacterIds?.length) {
      json["unlockedBondCharacterIds"] = msg.unlockedBondCharacterIds;
    }
    if (msg.activeBondCharacterIds?.length) {
      json["activeBondCharacterIds"] = msg.activeBondCharacterIds;
    }
    if (msg.outfitProgress?.length) {
      json["outfitProgress"] = msg.outfitProgress.map(
        OnlineOutfitProgressJSON._writeMessage
      );
    }
    if (msg.characterChallenge != void 0) {
      const _characterChallenge_ = OnlineCharacterChallengeJSON._writeMessage(
        msg.characterChallenge
      );
      json["characterChallenge"] = _characterChallenge_;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _characters_ = json["characters"];
    if (_characters_) {
      for (const item of _characters_) {
        const m = OnlineCharacterJSON.initialize();
        OnlineCharacterJSON._readMessage(m, item);
        msg.characters.push(m);
      }
    }
    const _ownedCharacterIds_ = json["ownedCharacterIds"] ?? json["owned_character_ids"];
    if (_ownedCharacterIds_) {
      msg.ownedCharacterIds = _ownedCharacterIds_;
    }
    const _selectedCharacterId_ = json["selectedCharacterId"] ?? json["selected_character_id"];
    if (_selectedCharacterId_) {
      msg.selectedCharacterId = _selectedCharacterId_;
    }
    const _ticketOffers_ = json["ticketOffers"] ?? json["ticket_offers"];
    if (_ticketOffers_) {
      for (const item of _ticketOffers_) {
        const m = OnlineTicketOfferJSON.initialize();
        OnlineTicketOfferJSON._readMessage(m, item);
        msg.ticketOffers.push(m);
      }
    }
    const _gems_ = json["gems"];
    if (_gems_) {
      msg.gems = protoscript.parseNumber(_gems_);
    }
    const _outfitPrice_ = json["outfitPrice"] ?? json["outfit_price"];
    if (_outfitPrice_) {
      msg.outfitPrice = protoscript.parseNumber(_outfitPrice_);
    }
    const _unlockedBondCharacterIds_ = json["unlockedBondCharacterIds"] ?? json["unlocked_bond_character_ids"];
    if (_unlockedBondCharacterIds_) {
      msg.unlockedBondCharacterIds = _unlockedBondCharacterIds_;
    }
    const _activeBondCharacterIds_ = json["activeBondCharacterIds"] ?? json["active_bond_character_ids"];
    if (_activeBondCharacterIds_) {
      msg.activeBondCharacterIds = _activeBondCharacterIds_;
    }
    const _outfitProgress_ = json["outfitProgress"] ?? json["outfit_progress"];
    if (_outfitProgress_) {
      for (const item of _outfitProgress_) {
        const m = OnlineOutfitProgressJSON.initialize();
        OnlineOutfitProgressJSON._readMessage(m, item);
        msg.outfitProgress.push(m);
      }
    }
    const _characterChallenge_ = json["characterChallenge"] ?? json["character_challenge"];
    if (_characterChallenge_) {
      msg.characterChallenge = OnlineCharacterChallengeJSON.initialize();
      OnlineCharacterChallengeJSON._readMessage(
        msg.characterChallenge,
        _characterChallenge_
      );
    }
    return msg;
  }
};
export const OnlineCharacterChallengeJSON = {
  /**
   * Serializes OnlineCharacterChallenge to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineCharacterChallengeJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineCharacterChallenge from JSON.
   */
  decode: function(json) {
    return OnlineCharacterChallengeJSON._readMessage(
      OnlineCharacterChallengeJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineCharacterChallenge with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      characterId: "",
      status: OnlineChallengeStatus._fromInt(0),
      matchId: "",
      playerScore: 0,
      targetScore: 0,
      awardedGems: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.characterId) {
      json["characterId"] = msg.characterId;
    }
    if (msg.status && OnlineChallengeStatusJSON._toInt(msg.status)) {
      json["status"] = msg.status;
    }
    if (msg.matchId) {
      json["matchId"] = msg.matchId;
    }
    if (msg.playerScore) {
      json["playerScore"] = msg.playerScore;
    }
    if (msg.targetScore) {
      json["targetScore"] = msg.targetScore;
    }
    if (msg.awardedGems) {
      json["awardedGems"] = msg.awardedGems;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = _id_;
    }
    const _characterId_ = json["characterId"] ?? json["character_id"];
    if (_characterId_) {
      msg.characterId = _characterId_;
    }
    const _status_ = json["status"];
    if (_status_) {
      msg.status = OnlineChallengeStatus._fromInt(_status_);
    }
    const _matchId_ = json["matchId"] ?? json["match_id"];
    if (_matchId_) {
      msg.matchId = _matchId_;
    }
    const _playerScore_ = json["playerScore"] ?? json["player_score"];
    if (_playerScore_) {
      msg.playerScore = protoscript.parseNumber(_playerScore_);
    }
    const _targetScore_ = json["targetScore"] ?? json["target_score"];
    if (_targetScore_) {
      msg.targetScore = protoscript.parseNumber(_targetScore_);
    }
    const _awardedGems_ = json["awardedGems"] ?? json["awarded_gems"];
    if (_awardedGems_) {
      msg.awardedGems = protoscript.parseNumber(_awardedGems_);
    }
    return msg;
  }
};
export const OnlineCharacterChallengeRequestJSON = {
  /**
   * Serializes OnlineCharacterChallengeRequest to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      OnlineCharacterChallengeRequestJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes OnlineCharacterChallengeRequest from JSON.
   */
  decode: function(json) {
    return OnlineCharacterChallengeRequestJSON._readMessage(
      OnlineCharacterChallengeRequestJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineCharacterChallengeRequest with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      challengeId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.challengeId) {
      json["challengeId"] = msg.challengeId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _challengeId_ = json["challengeId"] ?? json["challenge_id"];
    if (_challengeId_) {
      msg.challengeId = _challengeId_;
    }
    return msg;
  }
};
export const StartOnlineCharacterChallengePayloadJSON = {
  /**
   * Serializes StartOnlineCharacterChallengePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      StartOnlineCharacterChallengePayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes StartOnlineCharacterChallengePayload from JSON.
   */
  decode: function(json) {
    return StartOnlineCharacterChallengePayloadJSON._readMessage(
      StartOnlineCharacterChallengePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes StartOnlineCharacterChallengePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      challengeId: "",
      personId: 0,
      matchId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.challengeId) {
      json["challengeId"] = msg.challengeId;
    }
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.matchId) {
      json["matchId"] = msg.matchId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _challengeId_ = json["challengeId"] ?? json["challenge_id"];
    if (_challengeId_) {
      msg.challengeId = _challengeId_;
    }
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _matchId_ = json["matchId"] ?? json["match_id"];
    if (_matchId_) {
      msg.matchId = _matchId_;
    }
    return msg;
  }
};
export const FinishOnlineCharacterChallengePayloadJSON = {
  /**
   * Serializes FinishOnlineCharacterChallengePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      FinishOnlineCharacterChallengePayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes FinishOnlineCharacterChallengePayload from JSON.
   */
  decode: function(json) {
    return FinishOnlineCharacterChallengePayloadJSON._readMessage(
      FinishOnlineCharacterChallengePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes FinishOnlineCharacterChallengePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      challengeId: "",
      personId: 0,
      matchId: "",
      playerScore: 0,
      targetScore: 0,
      forfeited: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.challengeId) {
      json["challengeId"] = msg.challengeId;
    }
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.matchId) {
      json["matchId"] = msg.matchId;
    }
    if (msg.playerScore) {
      json["playerScore"] = msg.playerScore;
    }
    if (msg.targetScore) {
      json["targetScore"] = msg.targetScore;
    }
    if (msg.forfeited) {
      json["forfeited"] = msg.forfeited;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _challengeId_ = json["challengeId"] ?? json["challenge_id"];
    if (_challengeId_) {
      msg.challengeId = _challengeId_;
    }
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _matchId_ = json["matchId"] ?? json["match_id"];
    if (_matchId_) {
      msg.matchId = _matchId_;
    }
    const _playerScore_ = json["playerScore"] ?? json["player_score"];
    if (_playerScore_) {
      msg.playerScore = protoscript.parseNumber(_playerScore_);
    }
    const _targetScore_ = json["targetScore"] ?? json["target_score"];
    if (_targetScore_) {
      msg.targetScore = protoscript.parseNumber(_targetScore_);
    }
    const _forfeited_ = json["forfeited"];
    if (_forfeited_) {
      msg.forfeited = _forfeited_;
    }
    return msg;
  }
};
export const OnlineOutfitProgressJSON = {
  /**
   * Serializes OnlineOutfitProgress to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineOutfitProgressJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineOutfitProgress from JSON.
   */
  decode: function(json) {
    return OnlineOutfitProgressJSON._readMessage(
      OnlineOutfitProgressJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineOutfitProgress with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      spentGems: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.characterId) {
      json["characterId"] = msg.characterId;
    }
    if (msg.spentGems) {
      json["spentGems"] = msg.spentGems;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _characterId_ = json["characterId"] ?? json["character_id"];
    if (_characterId_) {
      msg.characterId = _characterId_;
    }
    const _spentGems_ = json["spentGems"] ?? json["spent_gems"];
    if (_spentGems_) {
      msg.spentGems = protoscript.parseNumber(_spentGems_);
    }
    return msg;
  }
};
export const ContributeOnlineOutfitPayloadJSON = {
  /**
   * Serializes ContributeOnlineOutfitPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(ContributeOnlineOutfitPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes ContributeOnlineOutfitPayload from JSON.
   */
  decode: function(json) {
    return ContributeOnlineOutfitPayloadJSON._readMessage(
      ContributeOnlineOutfitPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes ContributeOnlineOutfitPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      amount: 0,
      requestId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.characterId) {
      json["characterId"] = msg.characterId;
    }
    if (msg.amount) {
      json["amount"] = msg.amount;
    }
    if (msg.requestId) {
      json["requestId"] = msg.requestId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _characterId_ = json["characterId"] ?? json["character_id"];
    if (_characterId_) {
      msg.characterId = _characterId_;
    }
    const _amount_ = json["amount"];
    if (_amount_) {
      msg.amount = protoscript.parseNumber(_amount_);
    }
    const _requestId_ = json["requestId"] ?? json["request_id"];
    if (_requestId_) {
      msg.requestId = _requestId_;
    }
    return msg;
  }
};
export const OnlinePlayerCharacterJSON = {
  /**
   * Serializes OnlinePlayerCharacter to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlinePlayerCharacterJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlinePlayerCharacter from JSON.
   */
  decode: function(json) {
    return OnlinePlayerCharacterJSON._readMessage(
      OnlinePlayerCharacterJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlinePlayerCharacter with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      characterId: "",
      bondOutfit: false,
      bondUnlocked: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.characterId) {
      json["characterId"] = msg.characterId;
    }
    if (msg.bondOutfit) {
      json["bondOutfit"] = msg.bondOutfit;
    }
    if (msg.bondUnlocked) {
      json["bondUnlocked"] = msg.bondUnlocked;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _characterId_ = json["characterId"] ?? json["character_id"];
    if (_characterId_) {
      msg.characterId = _characterId_;
    }
    const _bondOutfit_ = json["bondOutfit"] ?? json["bond_outfit"];
    if (_bondOutfit_) {
      msg.bondOutfit = _bondOutfit_;
    }
    const _bondUnlocked_ = json["bondUnlocked"] ?? json["bond_unlocked"];
    if (_bondUnlocked_) {
      msg.bondUnlocked = _bondUnlocked_;
    }
    return msg;
  }
};
export const GetPlayerCharactersResponseJSON = {
  /**
   * Serializes GetPlayerCharactersResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GetPlayerCharactersResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes GetPlayerCharactersResponse from JSON.
   */
  decode: function(json) {
    return GetPlayerCharactersResponseJSON._readMessage(
      GetPlayerCharactersResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GetPlayerCharactersResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      players: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.players?.length) {
      json["players"] = msg.players.map(
        OnlinePlayerCharacterJSON._writeMessage
      );
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _players_ = json["players"];
    if (_players_) {
      for (const item of _players_) {
        const m = OnlinePlayerCharacterJSON.initialize();
        OnlinePlayerCharacterJSON._readMessage(m, item);
        msg.players.push(m);
      }
    }
    return msg;
  }
};
export const OnlineTicketRequestJSON = {
  /**
   * Serializes OnlineTicketRequest to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineTicketRequestJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineTicketRequest from JSON.
   */
  decode: function(json) {
    return OnlineTicketRequestJSON._readMessage(
      OnlineTicketRequestJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineTicketRequest with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      type: OnlineTicketType._fromInt(0),
      requestId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.type && OnlineTicketTypeJSON._toInt(msg.type)) {
      json["type"] = msg.type;
    }
    if (msg.requestId) {
      json["requestId"] = msg.requestId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _type_ = json["type"];
    if (_type_) {
      msg.type = OnlineTicketType._fromInt(_type_);
    }
    const _requestId_ = json["requestId"] ?? json["request_id"];
    if (_requestId_) {
      msg.requestId = _requestId_;
    }
    return msg;
  }
};
export const OnlineTicketResultJSON = {
  /**
   * Serializes OnlineTicketResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineTicketResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineTicketResult from JSON.
   */
  decode: function(json) {
    return OnlineTicketResultJSON._readMessage(
      OnlineTicketResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineTicketResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      account: OnlineAccountJSON.initialize(),
      collection: OnlineCharacterCollectionJSON.initialize(),
      acquiredCharacterId: void 0,
      awardedGems: 0,
      characterChallenge: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.account) {
      const _account_ = OnlineAccountJSON._writeMessage(msg.account);
      if (Object.keys(_account_).length > 0) {
        json["account"] = _account_;
      }
    }
    if (msg.collection) {
      const _collection_ = OnlineCharacterCollectionJSON._writeMessage(
        msg.collection
      );
      if (Object.keys(_collection_).length > 0) {
        json["collection"] = _collection_;
      }
    }
    if (msg.acquiredCharacterId != void 0) {
      json["acquiredCharacterId"] = msg.acquiredCharacterId;
    }
    if (msg.awardedGems) {
      json["awardedGems"] = msg.awardedGems;
    }
    if (msg.characterChallenge != void 0) {
      const _characterChallenge_ = OnlineCharacterChallengeJSON._writeMessage(
        msg.characterChallenge
      );
      json["characterChallenge"] = _characterChallenge_;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _account_ = json["account"];
    if (_account_) {
      OnlineAccountJSON._readMessage(msg.account, _account_);
    }
    const _collection_ = json["collection"];
    if (_collection_) {
      OnlineCharacterCollectionJSON._readMessage(msg.collection, _collection_);
    }
    const _acquiredCharacterId_ = json["acquiredCharacterId"] ?? json["acquired_character_id"];
    if (_acquiredCharacterId_) {
      msg.acquiredCharacterId = _acquiredCharacterId_;
    }
    const _awardedGems_ = json["awardedGems"] ?? json["awarded_gems"];
    if (_awardedGems_) {
      msg.awardedGems = protoscript.parseNumber(_awardedGems_);
    }
    const _characterChallenge_ = json["characterChallenge"] ?? json["character_challenge"];
    if (_characterChallenge_) {
      msg.characterChallenge = OnlineCharacterChallengeJSON.initialize();
      OnlineCharacterChallengeJSON._readMessage(
        msg.characterChallenge,
        _characterChallenge_
      );
    }
    return msg;
  }
};
export const SelectOnlineCharacterPayloadJSON = {
  /**
   * Serializes SelectOnlineCharacterPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SelectOnlineCharacterPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes SelectOnlineCharacterPayload from JSON.
   */
  decode: function(json) {
    return SelectOnlineCharacterPayloadJSON._readMessage(
      SelectOnlineCharacterPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SelectOnlineCharacterPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.characterId) {
      json["characterId"] = msg.characterId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _characterId_ = json["characterId"] ?? json["character_id"];
    if (_characterId_) {
      msg.characterId = _characterId_;
    }
    return msg;
  }
};
export const TournamentBotPlayersResponseJSON = {
  /**
   * Serializes TournamentBotPlayersResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(TournamentBotPlayersResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes TournamentBotPlayersResponse from JSON.
   */
  decode: function(json) {
    return TournamentBotPlayersResponseJSON._readMessage(
      TournamentBotPlayersResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes TournamentBotPlayersResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personIds?.length) {
      json["personIds"] = msg.personIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personIds_ = json["personIds"] ?? json["person_ids"];
    if (_personIds_) {
      msg.personIds = _personIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const SelectOnlineOutfitPayloadJSON = {
  /**
   * Serializes SelectOnlineOutfitPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SelectOnlineOutfitPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes SelectOnlineOutfitPayload from JSON.
   */
  decode: function(json) {
    return SelectOnlineOutfitPayloadJSON._readMessage(
      SelectOnlineOutfitPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SelectOnlineOutfitPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      characterId: "",
      bondOutfit: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.characterId) {
      json["characterId"] = msg.characterId;
    }
    if (msg.bondOutfit) {
      json["bondOutfit"] = msg.bondOutfit;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _characterId_ = json["characterId"] ?? json["character_id"];
    if (_characterId_) {
      msg.characterId = _characterId_;
    }
    const _bondOutfit_ = json["bondOutfit"] ?? json["bond_outfit"];
    if (_bondOutfit_) {
      msg.bondOutfit = _bondOutfit_;
    }
    return msg;
  }
};
export const OnlineSessionPlayerJSON = {
  /**
   * Serializes OnlineSessionPlayer to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineSessionPlayerJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineSessionPlayer from JSON.
   */
  decode: function(json) {
    return OnlineSessionPlayerJSON._readMessage(
      OnlineSessionPlayerJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineSessionPlayer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      startingScore: 0,
      finalScore: 0,
      bot: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.startingScore) {
      json["startingScore"] = msg.startingScore;
    }
    if (msg.finalScore) {
      json["finalScore"] = msg.finalScore;
    }
    if (msg.bot != void 0) {
      const _bot_ = OnlineSessionBotJSON._writeMessage(msg.bot);
      json["bot"] = _bot_;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _startingScore_ = json["startingScore"] ?? json["starting_score"];
    if (_startingScore_) {
      msg.startingScore = protoscript.parseNumber(_startingScore_);
    }
    const _finalScore_ = json["finalScore"] ?? json["final_score"];
    if (_finalScore_) {
      msg.finalScore = protoscript.parseNumber(_finalScore_);
    }
    const _bot_ = json["bot"];
    if (_bot_) {
      msg.bot = OnlineSessionBotJSON.initialize();
      OnlineSessionBotJSON._readMessage(msg.bot, _bot_);
    }
    return msg;
  }
};
export const OnlineSessionBotJSON = {
  /**
   * Serializes OnlineSessionBot to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineSessionBotJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineSessionBot from JSON.
   */
  decode: function(json) {
    return OnlineSessionBotJSON._readMessage(
      OnlineSessionBotJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineSessionBot with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      rating: 0,
      rank: OnlineRank._fromInt(0),
      coins: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.rating) {
      json["rating"] = msg.rating;
    }
    if (msg.rank && OnlineRankJSON._toInt(msg.rank)) {
      json["rank"] = msg.rank;
    }
    if (msg.coins) {
      json["coins"] = msg.coins;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _rating_ = json["rating"];
    if (_rating_) {
      msg.rating = protoscript.parseDouble(_rating_);
    }
    const _rank_ = json["rank"];
    if (_rank_) {
      msg.rank = OnlineRank._fromInt(_rank_);
    }
    const _coins_ = json["coins"];
    if (_coins_) {
      msg.coins = protoscript.parseNumber(_coins_);
    }
    return msg;
  }
};
export const RecordOnlineSessionPayloadJSON = {
  /**
   * Serializes RecordOnlineSessionPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RecordOnlineSessionPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes RecordOnlineSessionPayload from JSON.
   */
  decode: function(json) {
    return RecordOnlineSessionPayloadJSON._readMessage(
      RecordOnlineSessionPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RecordOnlineSessionPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      matchId: "",
      lobbyId: 0,
      players: [],
      game: void 0,
      friendly: void 0,
      practice: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.matchId) {
      json["matchId"] = msg.matchId;
    }
    if (msg.lobbyId) {
      json["lobbyId"] = msg.lobbyId;
    }
    if (msg.players?.length) {
      json["players"] = msg.players.map(OnlineSessionPlayerJSON._writeMessage);
    }
    if (msg.game != void 0) {
      json["game"] = msg.game;
    }
    if (msg.friendly != void 0) {
      json["friendly"] = msg.friendly;
    }
    if (msg.practice != void 0) {
      json["practice"] = msg.practice;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _matchId_ = json["matchId"] ?? json["match_id"];
    if (_matchId_) {
      msg.matchId = _matchId_;
    }
    const _lobbyId_ = json["lobbyId"] ?? json["lobby_id"];
    if (_lobbyId_) {
      msg.lobbyId = protoscript.parseNumber(_lobbyId_);
    }
    const _players_ = json["players"];
    if (_players_) {
      for (const item of _players_) {
        const m = OnlineSessionPlayerJSON.initialize();
        OnlineSessionPlayerJSON._readMessage(m, item);
        msg.players.push(m);
      }
    }
    const _game_ = json["game"];
    if (_game_) {
      msg.game = _game_;
    }
    const _friendly_ = json["friendly"];
    if (_friendly_) {
      msg.friendly = _friendly_;
    }
    const _practice_ = json["practice"];
    if (_practice_) {
      msg.practice = _practice_;
    }
    return msg;
  }
};
export const GamingAccountsClaimPayloadJSON = {
  /**
   * Serializes GamingAccountsClaimPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GamingAccountsClaimPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes GamingAccountsClaimPayload from JSON.
   */
  decode: function(json) {
    return GamingAccountsClaimPayloadJSON._readMessage(
      GamingAccountsClaimPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GamingAccountsClaimPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      matchId: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personIds?.length) {
      json["personIds"] = msg.personIds;
    }
    if (msg.matchId != void 0) {
      json["matchId"] = msg.matchId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personIds_ = json["personIds"] ?? json["person_ids"];
    if (_personIds_) {
      msg.personIds = _personIds_.map(protoscript.parseNumber);
    }
    const _matchId_ = json["matchId"] ?? json["match_id"];
    if (_matchId_) {
      msg.matchId = _matchId_;
    }
    return msg;
  }
};
export const CreditGamingAchievementPayloadJSON = {
  /**
   * Serializes CreditGamingAchievementPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      CreditGamingAchievementPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes CreditGamingAchievementPayload from JSON.
   */
  decode: function(json) {
    return CreditGamingAchievementPayloadJSON._readMessage(
      CreditGamingAchievementPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes CreditGamingAchievementPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      achievementId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.achievementId) {
      json["achievementId"] = msg.achievementId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _achievementId_ = json["achievementId"] ?? json["achievement_id"];
    if (_achievementId_) {
      msg.achievementId = _achievementId_;
    }
    return msg;
  }
};
export const CreditGamingAchievementResponseJSON = {
  /**
   * Serializes CreditGamingAchievementResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      CreditGamingAchievementResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes CreditGamingAchievementResponse from JSON.
   */
  decode: function(json) {
    return CreditGamingAchievementResponseJSON._readMessage(
      CreditGamingAchievementResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes CreditGamingAchievementResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      account: OnlineAccountJSON.initialize(),
      claimedAt: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.account) {
      const _account_ = OnlineAccountJSON._writeMessage(msg.account);
      if (Object.keys(_account_).length > 0) {
        json["account"] = _account_;
      }
    }
    if (msg.claimedAt) {
      json["claimedAt"] = msg.claimedAt;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _account_ = json["account"];
    if (_account_) {
      OnlineAccountJSON._readMessage(msg.account, _account_);
    }
    const _claimedAt_ = json["claimedAt"] ?? json["claimed_at"];
    if (_claimedAt_) {
      msg.claimedAt = _claimedAt_;
    }
    return msg;
  }
};
export const GamingAccountsClaimResponseJSON = {
  /**
   * Serializes GamingAccountsClaimResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(GamingAccountsClaimResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes GamingAccountsClaimResponse from JSON.
   */
  decode: function(json) {
    return GamingAccountsClaimResponseJSON._readMessage(
      GamingAccountsClaimResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes GamingAccountsClaimResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ratings: [],
      legacyFingerprint: void 0,
      legacyChanges: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ratings?.length) {
      json["ratings"] = msg.ratings.map(OnlineRatingJSON._writeMessage);
    }
    if (msg.legacyFingerprint != void 0) {
      json["legacyFingerprint"] = msg.legacyFingerprint;
    }
    if (msg.legacyChanges?.length) {
      json["legacyChanges"] = msg.legacyChanges.map(
        OnlineRatingChangeJSON._writeMessage
      );
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ratings_ = json["ratings"];
    if (_ratings_) {
      for (const item of _ratings_) {
        const m = OnlineRatingJSON.initialize();
        OnlineRatingJSON._readMessage(m, item);
        msg.ratings.push(m);
      }
    }
    const _legacyFingerprint_ = json["legacyFingerprint"] ?? json["legacy_fingerprint"];
    if (_legacyFingerprint_) {
      msg.legacyFingerprint = _legacyFingerprint_;
    }
    const _legacyChanges_ = json["legacyChanges"] ?? json["legacy_changes"];
    if (_legacyChanges_) {
      for (const item of _legacyChanges_) {
        const m = OnlineRatingChangeJSON.initialize();
        OnlineRatingChangeJSON._readMessage(m, item);
        msg.legacyChanges.push(m);
      }
    }
    return msg;
  }
};
export const OnlineRatingChangeJSON = {
  /**
   * Serializes OnlineRatingChange to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineRatingChangeJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineRatingChange from JSON.
   */
  decode: function(json) {
    return OnlineRatingChangeJSON._readMessage(
      OnlineRatingChangeJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineRatingChange with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      before: 0,
      after: 0,
      rankBefore: OnlineRank._fromInt(0),
      rankAfter: OnlineRank._fromInt(0),
      place: 0,
      coinsBefore: void 0,
      coinsAfter: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.before) {
      json["before"] = msg.before;
    }
    if (msg.after) {
      json["after"] = msg.after;
    }
    if (msg.rankBefore && OnlineRankJSON._toInt(msg.rankBefore)) {
      json["rankBefore"] = msg.rankBefore;
    }
    if (msg.rankAfter && OnlineRankJSON._toInt(msg.rankAfter)) {
      json["rankAfter"] = msg.rankAfter;
    }
    if (msg.place) {
      json["place"] = msg.place;
    }
    if (msg.coinsBefore != void 0) {
      json["coinsBefore"] = msg.coinsBefore;
    }
    if (msg.coinsAfter != void 0) {
      json["coinsAfter"] = msg.coinsAfter;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _before_ = json["before"];
    if (_before_) {
      msg.before = protoscript.parseDouble(_before_);
    }
    const _after_ = json["after"];
    if (_after_) {
      msg.after = protoscript.parseDouble(_after_);
    }
    const _rankBefore_ = json["rankBefore"] ?? json["rank_before"];
    if (_rankBefore_) {
      msg.rankBefore = OnlineRank._fromInt(_rankBefore_);
    }
    const _rankAfter_ = json["rankAfter"] ?? json["rank_after"];
    if (_rankAfter_) {
      msg.rankAfter = OnlineRank._fromInt(_rankAfter_);
    }
    const _place_ = json["place"];
    if (_place_) {
      msg.place = protoscript.parseNumber(_place_);
    }
    const _coinsBefore_ = json["coinsBefore"] ?? json["coins_before"];
    if (_coinsBefore_) {
      msg.coinsBefore = protoscript.parseNumber(_coinsBefore_);
    }
    const _coinsAfter_ = json["coinsAfter"] ?? json["coins_after"];
    if (_coinsAfter_) {
      msg.coinsAfter = protoscript.parseNumber(_coinsAfter_);
    }
    return msg;
  }
};
export const RecordOnlineSessionResponseJSON = {
  /**
   * Serializes RecordOnlineSessionResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(RecordOnlineSessionResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes RecordOnlineSessionResponse from JSON.
   */
  decode: function(json) {
    return RecordOnlineSessionResponseJSON._readMessage(
      RecordOnlineSessionResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes RecordOnlineSessionResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      changes: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.changes?.length) {
      json["changes"] = msg.changes.map(OnlineRatingChangeJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _changes_ = json["changes"];
    if (_changes_) {
      for (const item of _changes_) {
        const m = OnlineRatingChangeJSON.initialize();
        OnlineRatingChangeJSON._readMessage(m, item);
        msg.changes.push(m);
      }
    }
    return msg;
  }
};
export const E2eCreateAccountsPayloadJSON = {
  /**
   * Serializes E2eCreateAccountsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(E2eCreateAccountsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes E2eCreateAccountsPayload from JSON.
   */
  decode: function(json) {
    return E2eCreateAccountsPayloadJSON._readMessage(
      E2eCreateAccountsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes E2eCreateAccountsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.people?.length) {
      json["people"] = msg.people.map(
        PersonsCreateAccountPayloadJSON._writeMessage
      );
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _people_ = json["people"];
    if (_people_) {
      for (const item of _people_) {
        const m = PersonsCreateAccountPayloadJSON.initialize();
        PersonsCreateAccountPayloadJSON._readMessage(m, item);
        msg.people.push(m);
      }
    }
    return msg;
  }
};
export const E2eCreateAccountsResponseJSON = {
  /**
   * Serializes E2eCreateAccountsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(E2eCreateAccountsResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes E2eCreateAccountsResponse from JSON.
   */
  decode: function(json) {
    return E2eCreateAccountsResponseJSON._readMessage(
      E2eCreateAccountsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes E2eCreateAccountsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personIds?.length) {
      json["personIds"] = msg.personIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personIds_ = json["personIds"] ?? json["person_ids"];
    if (_personIds_) {
      msg.personIds = _personIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const E2eEventPlayersPayloadJSON = {
  /**
   * Serializes E2eEventPlayersPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(E2eEventPlayersPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes E2eEventPlayersPayload from JSON.
   */
  decode: function(json) {
    return E2eEventPlayersPayloadJSON._readMessage(
      E2eEventPlayersPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes E2eEventPlayersPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      personIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    if (msg.personIds?.length) {
      json["personIds"] = msg.personIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    const _personIds_ = json["personIds"] ?? json["person_ids"];
    if (_personIds_) {
      msg.personIds = _personIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const AuthRequestRegistrationPayloadJSON = {
  /**
   * Serializes AuthRequestRegistrationPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthRequestRegistrationPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthRequestRegistrationPayload from JSON.
   */
  decode: function(json) {
    return AuthRequestRegistrationPayloadJSON._readMessage(
      AuthRequestRegistrationPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthRequestRegistrationPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      title: "",
      password: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.password) {
      json["password"] = msg.password;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _password_ = json["password"];
    if (_password_) {
      msg.password = _password_;
    }
    return msg;
  }
};
export const AuthRequestRegistrationResponseJSON = {
  /**
   * Serializes AuthRequestRegistrationResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthRequestRegistrationResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthRequestRegistrationResponse from JSON.
   */
  decode: function(json) {
    return AuthRequestRegistrationResponseJSON._readMessage(
      AuthRequestRegistrationResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthRequestRegistrationResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      approvalCode: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.approvalCode) {
      json["approvalCode"] = msg.approvalCode;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _approvalCode_ = json["approvalCode"] ?? json["approval_code"];
    if (_approvalCode_) {
      msg.approvalCode = _approvalCode_;
    }
    return msg;
  }
};
export const AuthApproveRegistrationPayloadJSON = {
  /**
   * Serializes AuthApproveRegistrationPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthApproveRegistrationPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthApproveRegistrationPayload from JSON.
   */
  decode: function(json) {
    return AuthApproveRegistrationPayloadJSON._readMessage(
      AuthApproveRegistrationPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthApproveRegistrationPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      approvalCode: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.approvalCode) {
      json["approvalCode"] = msg.approvalCode;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _approvalCode_ = json["approvalCode"] ?? json["approval_code"];
    if (_approvalCode_) {
      msg.approvalCode = _approvalCode_;
    }
    return msg;
  }
};
export const AuthApproveRegistrationResponseJSON = {
  /**
   * Serializes AuthApproveRegistrationResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthApproveRegistrationResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthApproveRegistrationResponse from JSON.
   */
  decode: function(json) {
    return AuthApproveRegistrationResponseJSON._readMessage(
      AuthApproveRegistrationResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthApproveRegistrationResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    return msg;
  }
};
export const AuthAuthorizePayloadJSON = {
  /**
   * Serializes AuthAuthorizePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthAuthorizePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthAuthorizePayload from JSON.
   */
  decode: function(json) {
    return AuthAuthorizePayloadJSON._readMessage(
      AuthAuthorizePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthAuthorizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      password: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.password) {
      json["password"] = msg.password;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _password_ = json["password"];
    if (_password_) {
      msg.password = _password_;
    }
    return msg;
  }
};
export const AuthAuthorizeResponseJSON = {
  /**
   * Serializes AuthAuthorizeResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthAuthorizeResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthAuthorizeResponse from JSON.
   */
  decode: function(json) {
    return AuthAuthorizeResponseJSON._readMessage(
      AuthAuthorizeResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthAuthorizeResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      authToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.authToken) {
      json["authToken"] = msg.authToken;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _authToken_ = json["authToken"] ?? json["auth_token"];
    if (_authToken_) {
      msg.authToken = _authToken_;
    }
    return msg;
  }
};
export const CodeAccountRegisterPayloadJSON = {
  /**
   * Serializes CodeAccountRegisterPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(CodeAccountRegisterPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes CodeAccountRegisterPayload from JSON.
   */
  decode: function(json) {
    return CodeAccountRegisterPayloadJSON._readMessage(
      CodeAccountRegisterPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes CodeAccountRegisterPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      username: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.username) {
      json["username"] = msg.username;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _username_ = json["username"];
    if (_username_) {
      msg.username = _username_;
    }
    return msg;
  }
};
export const CodeAccountRegisterResponseJSON = {
  /**
   * Serializes CodeAccountRegisterResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(CodeAccountRegisterResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes CodeAccountRegisterResponse from JSON.
   */
  decode: function(json) {
    return CodeAccountRegisterResponseJSON._readMessage(
      CodeAccountRegisterResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes CodeAccountRegisterResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      authToken: "",
      passphrase: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.authToken) {
      json["authToken"] = msg.authToken;
    }
    if (msg.passphrase) {
      json["passphrase"] = msg.passphrase;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _authToken_ = json["authToken"] ?? json["auth_token"];
    if (_authToken_) {
      msg.authToken = _authToken_;
    }
    const _passphrase_ = json["passphrase"];
    if (_passphrase_) {
      msg.passphrase = _passphrase_;
    }
    return msg;
  }
};
export const CodePhraseAuthorizePayloadJSON = {
  /**
   * Serializes CodePhraseAuthorizePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(CodePhraseAuthorizePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes CodePhraseAuthorizePayload from JSON.
   */
  decode: function(json) {
    return CodePhraseAuthorizePayloadJSON._readMessage(
      CodePhraseAuthorizePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes CodePhraseAuthorizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      passphrase: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.passphrase) {
      json["passphrase"] = msg.passphrase;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _passphrase_ = json["passphrase"];
    if (_passphrase_) {
      msg.passphrase = _passphrase_;
    }
    return msg;
  }
};
export const AuthQuickAuthorizePayloadJSON = {
  /**
   * Serializes AuthQuickAuthorizePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthQuickAuthorizePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthQuickAuthorizePayload from JSON.
   */
  decode: function(json) {
    return AuthQuickAuthorizePayloadJSON._readMessage(
      AuthQuickAuthorizePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthQuickAuthorizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      authToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.authToken) {
      json["authToken"] = msg.authToken;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _authToken_ = json["authToken"] ?? json["auth_token"];
    if (_authToken_) {
      msg.authToken = _authToken_;
    }
    return msg;
  }
};
export const AuthQuickAuthorizeResponseJSON = {
  /**
   * Serializes AuthQuickAuthorizeResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthQuickAuthorizeResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthQuickAuthorizeResponse from JSON.
   */
  decode: function(json) {
    return AuthQuickAuthorizeResponseJSON._readMessage(
      AuthQuickAuthorizeResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthQuickAuthorizeResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      authSuccess: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.authSuccess) {
      json["authSuccess"] = msg.authSuccess;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _authSuccess_ = json["authSuccess"] ?? json["auth_success"];
    if (_authSuccess_) {
      msg.authSuccess = _authSuccess_;
    }
    return msg;
  }
};
export const AuthMePayloadJSON = {
  /**
   * Serializes AuthMePayload to JSON.
   */
  encode: function(_msg) {
    return "{}";
  },
  /**
   * Deserializes AuthMePayload from JSON.
   */
  decode: function(_json) {
    return {};
  },
  /**
   * Initializes AuthMePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg) {
    return {};
  },
  /**
   * @private
   */
  _readMessage: function(msg, _json) {
    return msg;
  }
};
export const AuthMeResponseJSON = {
  /**
   * Serializes AuthMeResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthMeResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthMeResponse from JSON.
   */
  decode: function(json) {
    return AuthMeResponseJSON._readMessage(
      AuthMeResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthMeResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      country: "",
      city: "",
      email: "",
      phone: "",
      tenhouId: "",
      title: "",
      hasAvatar: false,
      lastUpdate: "",
      roninId: "",
      codeAccount: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.country) {
      json["country"] = msg.country;
    }
    if (msg.city) {
      json["city"] = msg.city;
    }
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.phone) {
      json["phone"] = msg.phone;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.lastUpdate) {
      json["lastUpdate"] = msg.lastUpdate;
    }
    if (msg.roninId) {
      json["roninId"] = msg.roninId;
    }
    if (msg.codeAccount) {
      json["codeAccount"] = msg.codeAccount;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _country_ = json["country"];
    if (_country_) {
      msg.country = _country_;
    }
    const _city_ = json["city"];
    if (_city_) {
      msg.city = _city_;
    }
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _phone_ = json["phone"];
    if (_phone_) {
      msg.phone = _phone_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _lastUpdate_ = json["lastUpdate"] ?? json["last_update"];
    if (_lastUpdate_) {
      msg.lastUpdate = _lastUpdate_;
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    const _codeAccount_ = json["codeAccount"] ?? json["code_account"];
    if (_codeAccount_) {
      msg.codeAccount = _codeAccount_;
    }
    return msg;
  }
};
export const AuthChangePasswordPayloadJSON = {
  /**
   * Serializes AuthChangePasswordPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthChangePasswordPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthChangePasswordPayload from JSON.
   */
  decode: function(json) {
    return AuthChangePasswordPayloadJSON._readMessage(
      AuthChangePasswordPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthChangePasswordPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      password: "",
      newPassword: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.password) {
      json["password"] = msg.password;
    }
    if (msg.newPassword) {
      json["newPassword"] = msg.newPassword;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _password_ = json["password"];
    if (_password_) {
      msg.password = _password_;
    }
    const _newPassword_ = json["newPassword"] ?? json["new_password"];
    if (_newPassword_) {
      msg.newPassword = _newPassword_;
    }
    return msg;
  }
};
export const AuthChangePasswordResponseJSON = {
  /**
   * Serializes AuthChangePasswordResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AuthChangePasswordResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes AuthChangePasswordResponse from JSON.
   */
  decode: function(json) {
    return AuthChangePasswordResponseJSON._readMessage(
      AuthChangePasswordResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthChangePasswordResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      authToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.authToken) {
      json["authToken"] = msg.authToken;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _authToken_ = json["authToken"] ?? json["auth_token"];
    if (_authToken_) {
      msg.authToken = _authToken_;
    }
    return msg;
  }
};
export const AuthRequestResetPasswordPayloadJSON = {
  /**
   * Serializes AuthRequestResetPasswordPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthRequestResetPasswordPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthRequestResetPasswordPayload from JSON.
   */
  decode: function(json) {
    return AuthRequestResetPasswordPayloadJSON._readMessage(
      AuthRequestResetPasswordPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthRequestResetPasswordPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.email) {
      json["email"] = msg.email;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    return msg;
  }
};
export const AuthRequestResetPasswordResponseJSON = {
  /**
   * Serializes AuthRequestResetPasswordResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthRequestResetPasswordResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthRequestResetPasswordResponse from JSON.
   */
  decode: function(json) {
    return AuthRequestResetPasswordResponseJSON._readMessage(
      AuthRequestResetPasswordResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthRequestResetPasswordResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      resetToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.resetToken) {
      json["resetToken"] = msg.resetToken;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _resetToken_ = json["resetToken"] ?? json["reset_token"];
    if (_resetToken_) {
      msg.resetToken = _resetToken_;
    }
    return msg;
  }
};
export const AuthApproveResetPasswordPayloadJSON = {
  /**
   * Serializes AuthApproveResetPasswordPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthApproveResetPasswordPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthApproveResetPasswordPayload from JSON.
   */
  decode: function(json) {
    return AuthApproveResetPasswordPayloadJSON._readMessage(
      AuthApproveResetPasswordPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthApproveResetPasswordPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      resetToken: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.resetToken) {
      json["resetToken"] = msg.resetToken;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _resetToken_ = json["resetToken"] ?? json["reset_token"];
    if (_resetToken_) {
      msg.resetToken = _resetToken_;
    }
    return msg;
  }
};
export const AuthApproveResetPasswordResponseJSON = {
  /**
   * Serializes AuthApproveResetPasswordResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AuthApproveResetPasswordResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AuthApproveResetPasswordResponse from JSON.
   */
  decode: function(json) {
    return AuthApproveResetPasswordResponseJSON._readMessage(
      AuthApproveResetPasswordResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AuthApproveResetPasswordResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      newTmpPassword: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.newTmpPassword) {
      json["newTmpPassword"] = msg.newTmpPassword;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _newTmpPassword_ = json["newTmpPassword"] ?? json["new_tmp_password"];
    if (_newTmpPassword_) {
      msg.newTmpPassword = _newTmpPassword_;
    }
    return msg;
  }
};
export const AccessGetEventAdminsPayloadJSON = {
  /**
   * Serializes AccessGetEventAdminsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AccessGetEventAdminsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AccessGetEventAdminsPayload from JSON.
   */
  decode: function(json) {
    return AccessGetEventAdminsPayloadJSON._readMessage(
      AccessGetEventAdminsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetEventAdminsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    return msg;
  }
};
export const AccessGetEventAdminsResponseJSON = {
  /**
   * Serializes AccessGetEventAdminsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AccessGetEventAdminsResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes AccessGetEventAdminsResponse from JSON.
   */
  decode: function(json) {
    return AccessGetEventAdminsResponseJSON._readMessage(
      AccessGetEventAdminsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetEventAdminsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      admins: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.admins?.length) {
      json["admins"] = msg.admins.map(protoAtoms.EventAdminJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _admins_ = json["admins"];
    if (_admins_) {
      for (const item of _admins_) {
        const m = protoAtoms.EventAdminJSON.initialize();
        protoAtoms.EventAdminJSON._readMessage(m, item);
        msg.admins.push(m);
      }
    }
    return msg;
  }
};
export const AccessGetEventRefereesPayloadJSON = {
  /**
   * Serializes AccessGetEventRefereesPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AccessGetEventRefereesPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AccessGetEventRefereesPayload from JSON.
   */
  decode: function(json) {
    return AccessGetEventRefereesPayloadJSON._readMessage(
      AccessGetEventRefereesPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetEventRefereesPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    return msg;
  }
};
export const AccessGetEventRefereesResponseJSON = {
  /**
   * Serializes AccessGetEventRefereesResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AccessGetEventRefereesResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AccessGetEventRefereesResponse from JSON.
   */
  decode: function(json) {
    return AccessGetEventRefereesResponseJSON._readMessage(
      AccessGetEventRefereesResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetEventRefereesResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      referees: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.referees?.length) {
      json["referees"] = msg.referees.map(
        protoAtoms.EventRefereeJSON._writeMessage
      );
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _referees_ = json["referees"];
    if (_referees_) {
      for (const item of _referees_) {
        const m = protoAtoms.EventRefereeJSON.initialize();
        protoAtoms.EventRefereeJSON._readMessage(m, item);
        msg.referees.push(m);
      }
    }
    return msg;
  }
};
export const AccessGetSuperadminFlagPayloadJSON = {
  /**
   * Serializes AccessGetSuperadminFlagPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AccessGetSuperadminFlagPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AccessGetSuperadminFlagPayload from JSON.
   */
  decode: function(json) {
    return AccessGetSuperadminFlagPayloadJSON._readMessage(
      AccessGetSuperadminFlagPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetSuperadminFlagPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    return msg;
  }
};
export const AccessGetSuperadminFlagResponseJSON = {
  /**
   * Serializes AccessGetSuperadminFlagResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AccessGetSuperadminFlagResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AccessGetSuperadminFlagResponse from JSON.
   */
  decode: function(json) {
    return AccessGetSuperadminFlagResponseJSON._readMessage(
      AccessGetSuperadminFlagResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetSuperadminFlagResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      isAdmin: false,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.isAdmin) {
      json["isAdmin"] = msg.isAdmin;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _isAdmin_ = json["isAdmin"] ?? json["is_admin"];
    if (_isAdmin_) {
      msg.isAdmin = _isAdmin_;
    }
    return msg;
  }
};
export const AccessGetOwnedEventIdsPayloadJSON = {
  /**
   * Serializes AccessGetOwnedEventIdsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AccessGetOwnedEventIdsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AccessGetOwnedEventIdsPayload from JSON.
   */
  decode: function(json) {
    return AccessGetOwnedEventIdsPayloadJSON._readMessage(
      AccessGetOwnedEventIdsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetOwnedEventIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    return msg;
  }
};
export const AccessGetOwnedEventIdsResponseJSON = {
  /**
   * Serializes AccessGetOwnedEventIdsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AccessGetOwnedEventIdsResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AccessGetOwnedEventIdsResponse from JSON.
   */
  decode: function(json) {
    return AccessGetOwnedEventIdsResponseJSON._readMessage(
      AccessGetOwnedEventIdsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessGetOwnedEventIdsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.eventIds?.length) {
      json["eventIds"] = msg.eventIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _eventIds_ = json["eventIds"] ?? json["event_ids"];
    if (_eventIds_) {
      msg.eventIds = _eventIds_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const AccessAddRuleForPersonPayloadJSON = {
  /**
   * Serializes AccessAddRuleForPersonPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(AccessAddRuleForPersonPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes AccessAddRuleForPersonPayload from JSON.
   */
  decode: function(json) {
    return AccessAddRuleForPersonPayloadJSON._readMessage(
      AccessAddRuleForPersonPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessAddRuleForPersonPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleName: "",
      ruleValue: 0,
      personId: 0,
      eventId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ruleName) {
      json["ruleName"] = msg.ruleName;
    }
    if (msg.ruleValue) {
      json["ruleValue"] = msg.ruleValue;
    }
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ruleName_ = json["ruleName"] ?? json["rule_name"];
    if (_ruleName_) {
      msg.ruleName = _ruleName_;
    }
    const _ruleValue_ = json["ruleValue"] ?? json["rule_value"];
    if (_ruleValue_) {
      msg.ruleValue = protoscript.parseNumber(_ruleValue_);
    }
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    return msg;
  }
};
export const AccessAddRuleForPersonResponseJSON = {
  /**
   * Serializes AccessAddRuleForPersonResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AccessAddRuleForPersonResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AccessAddRuleForPersonResponse from JSON.
   */
  decode: function(json) {
    return AccessAddRuleForPersonResponseJSON._readMessage(
      AccessAddRuleForPersonResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessAddRuleForPersonResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ruleId) {
      json["ruleId"] = msg.ruleId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ruleId_ = json["ruleId"] ?? json["rule_id"];
    if (_ruleId_) {
      msg.ruleId = protoscript.parseNumber(_ruleId_);
    }
    return msg;
  }
};
export const AccessDeleteRuleForPersonPayloadJSON = {
  /**
   * Serializes AccessDeleteRuleForPersonPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      AccessDeleteRuleForPersonPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes AccessDeleteRuleForPersonPayload from JSON.
   */
  decode: function(json) {
    return AccessDeleteRuleForPersonPayloadJSON._readMessage(
      AccessDeleteRuleForPersonPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes AccessDeleteRuleForPersonPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ruleId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ruleId) {
      json["ruleId"] = msg.ruleId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ruleId_ = json["ruleId"] ?? json["rule_id"];
    if (_ruleId_) {
      msg.ruleId = protoscript.parseNumber(_ruleId_);
    }
    return msg;
  }
};
export const PersonsCreateAccountPayloadJSON = {
  /**
   * Serializes PersonsCreateAccountPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsCreateAccountPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsCreateAccountPayload from JSON.
   */
  decode: function(json) {
    return PersonsCreateAccountPayloadJSON._readMessage(
      PersonsCreateAccountPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsCreateAccountPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      email: "",
      password: "",
      title: "",
      city: "",
      phone: "",
      tenhouId: "",
      country: "",
      roninId: void 0,
      nickname: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.password) {
      json["password"] = msg.password;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.city) {
      json["city"] = msg.city;
    }
    if (msg.phone) {
      json["phone"] = msg.phone;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.country) {
      json["country"] = msg.country;
    }
    if (msg.roninId != void 0) {
      json["roninId"] = msg.roninId;
    }
    if (msg.nickname != void 0) {
      json["nickname"] = msg.nickname;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _password_ = json["password"];
    if (_password_) {
      msg.password = _password_;
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _city_ = json["city"];
    if (_city_) {
      msg.city = _city_;
    }
    const _phone_ = json["phone"];
    if (_phone_) {
      msg.phone = _phone_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _country_ = json["country"];
    if (_country_) {
      msg.country = _country_;
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    return msg;
  }
};
export const PersonsCreateAccountResponseJSON = {
  /**
   * Serializes PersonsCreateAccountResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsCreateAccountResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsCreateAccountResponse from JSON.
   */
  decode: function(json) {
    return PersonsCreateAccountResponseJSON._readMessage(
      PersonsCreateAccountResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsCreateAccountResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    return msg;
  }
};
export const PersonsUpdatePersonalInfoPayloadJSON = {
  /**
   * Serializes PersonsUpdatePersonalInfoPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsUpdatePersonalInfoPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsUpdatePersonalInfoPayload from JSON.
   */
  decode: function(json) {
    return PersonsUpdatePersonalInfoPayloadJSON._readMessage(
      PersonsUpdatePersonalInfoPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsUpdatePersonalInfoPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      title: "",
      country: "",
      city: "",
      email: "",
      phone: "",
      tenhouId: "",
      hasAvatar: false,
      avatarData: "",
      msNickname: void 0,
      msFriendId: void 0,
      msAccountId: void 0,
      roninId: void 0,
      nickname: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.title) {
      json["title"] = msg.title;
    }
    if (msg.country) {
      json["country"] = msg.country;
    }
    if (msg.city) {
      json["city"] = msg.city;
    }
    if (msg.email) {
      json["email"] = msg.email;
    }
    if (msg.phone) {
      json["phone"] = msg.phone;
    }
    if (msg.tenhouId) {
      json["tenhouId"] = msg.tenhouId;
    }
    if (msg.hasAvatar) {
      json["hasAvatar"] = msg.hasAvatar;
    }
    if (msg.avatarData) {
      json["avatarData"] = msg.avatarData;
    }
    if (msg.msNickname != void 0) {
      json["msNickname"] = msg.msNickname;
    }
    if (msg.msFriendId != void 0) {
      json["msFriendId"] = msg.msFriendId;
    }
    if (msg.msAccountId != void 0) {
      json["msAccountId"] = msg.msAccountId;
    }
    if (msg.roninId != void 0) {
      json["roninId"] = msg.roninId;
    }
    if (msg.nickname != void 0) {
      json["nickname"] = msg.nickname;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _title_ = json["title"];
    if (_title_) {
      msg.title = _title_;
    }
    const _country_ = json["country"];
    if (_country_) {
      msg.country = _country_;
    }
    const _city_ = json["city"];
    if (_city_) {
      msg.city = _city_;
    }
    const _email_ = json["email"];
    if (_email_) {
      msg.email = _email_;
    }
    const _phone_ = json["phone"];
    if (_phone_) {
      msg.phone = _phone_;
    }
    const _tenhouId_ = json["tenhouId"] ?? json["tenhou_id"];
    if (_tenhouId_) {
      msg.tenhouId = _tenhouId_;
    }
    const _hasAvatar_ = json["hasAvatar"] ?? json["has_avatar"];
    if (_hasAvatar_) {
      msg.hasAvatar = _hasAvatar_;
    }
    const _avatarData_ = json["avatarData"] ?? json["avatar_data"];
    if (_avatarData_) {
      msg.avatarData = _avatarData_;
    }
    const _msNickname_ = json["msNickname"] ?? json["ms_nickname"];
    if (_msNickname_) {
      msg.msNickname = _msNickname_;
    }
    const _msFriendId_ = json["msFriendId"] ?? json["ms_friend_id"];
    if (_msFriendId_) {
      msg.msFriendId = protoscript.parseNumber(_msFriendId_);
    }
    const _msAccountId_ = json["msAccountId"] ?? json["ms_account_id"];
    if (_msAccountId_) {
      msg.msAccountId = protoscript.parseNumber(_msAccountId_);
    }
    const _roninId_ = json["roninId"] ?? json["ronin_id"];
    if (_roninId_) {
      msg.roninId = _roninId_;
    }
    const _nickname_ = json["nickname"];
    if (_nickname_) {
      msg.nickname = _nickname_;
    }
    return msg;
  }
};
export const PersonsGetPersonalInfoPayloadJSON = {
  /**
   * Serializes PersonsGetPersonalInfoPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsGetPersonalInfoPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsGetPersonalInfoPayload from JSON.
   */
  decode: function(json) {
    return PersonsGetPersonalInfoPayloadJSON._readMessage(
      PersonsGetPersonalInfoPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsGetPersonalInfoPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ids?.length) {
      json["ids"] = msg.ids;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ids_ = json["ids"];
    if (_ids_) {
      msg.ids = _ids_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const PersonsGetPersonalInfoResponseJSON = {
  /**
   * Serializes PersonsGetPersonalInfoResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsGetPersonalInfoResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsGetPersonalInfoResponse from JSON.
   */
  decode: function(json) {
    return PersonsGetPersonalInfoResponseJSON._readMessage(
      PersonsGetPersonalInfoResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsGetPersonalInfoResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.people?.length) {
      json["people"] = msg.people.map(protoAtoms.PersonExJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _people_ = json["people"];
    if (_people_) {
      for (const item of _people_) {
        const m = protoAtoms.PersonExJSON.initialize();
        protoAtoms.PersonExJSON._readMessage(m, item);
        msg.people.push(m);
      }
    }
    return msg;
  }
};
export const PersonsFindByTenhouIdsPayloadJSON = {
  /**
   * Serializes PersonsFindByTenhouIdsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsFindByTenhouIdsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsFindByTenhouIdsPayload from JSON.
   */
  decode: function(json) {
    return PersonsFindByTenhouIdsPayloadJSON._readMessage(
      PersonsFindByTenhouIdsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsFindByTenhouIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ids?.length) {
      json["ids"] = msg.ids;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ids_ = json["ids"];
    if (_ids_) {
      msg.ids = _ids_;
    }
    return msg;
  }
};
export const PersonsFindByRoninIdsPayloadJSON = {
  /**
   * Serializes PersonsFindByRoninIdsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsFindByRoninIdsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsFindByRoninIdsPayload from JSON.
   */
  decode: function(json) {
    return PersonsFindByRoninIdsPayloadJSON._readMessage(
      PersonsFindByRoninIdsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsFindByRoninIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ids?.length) {
      json["ids"] = msg.ids;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ids_ = json["ids"];
    if (_ids_) {
      msg.ids = _ids_;
    }
    return msg;
  }
};
export const PersonsFindByMajsoulIdsPayloadJSON = {
  /**
   * Serializes PersonsFindByMajsoulIdsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsFindByMajsoulIdsPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsFindByMajsoulIdsPayload from JSON.
   */
  decode: function(json) {
    return PersonsFindByMajsoulIdsPayloadJSON._readMessage(
      PersonsFindByMajsoulIdsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsFindByMajsoulIdsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ids?.length) {
      json["ids"] = msg.ids.map(protoAtoms.MajsoulSearchExJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ids_ = json["ids"];
    if (_ids_) {
      for (const item of _ids_) {
        const m = protoAtoms.MajsoulSearchExJSON.initialize();
        protoAtoms.MajsoulSearchExJSON._readMessage(m, item);
        msg.ids.push(m);
      }
    }
    return msg;
  }
};
export const PersonsFindByTenhouIdsResponseJSON = {
  /**
   * Serializes PersonsFindByTenhouIdsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsFindByTenhouIdsResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsFindByTenhouIdsResponse from JSON.
   */
  decode: function(json) {
    return PersonsFindByTenhouIdsResponseJSON._readMessage(
      PersonsFindByTenhouIdsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsFindByTenhouIdsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.people?.length) {
      json["people"] = msg.people.map(protoAtoms.PersonExJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _people_ = json["people"];
    if (_people_) {
      for (const item of _people_) {
        const m = protoAtoms.PersonExJSON.initialize();
        protoAtoms.PersonExJSON._readMessage(m, item);
        msg.people.push(m);
      }
    }
    return msg;
  }
};
export const PersonsFindByTitlePayloadJSON = {
  /**
   * Serializes PersonsFindByTitlePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsFindByTitlePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsFindByTitlePayload from JSON.
   */
  decode: function(json) {
    return PersonsFindByTitlePayloadJSON._readMessage(
      PersonsFindByTitlePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsFindByTitlePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      query: "",
      includeCodeAccounts: void 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.query) {
      json["query"] = msg.query;
    }
    if (msg.includeCodeAccounts != void 0) {
      json["includeCodeAccounts"] = msg.includeCodeAccounts;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _query_ = json["query"];
    if (_query_) {
      msg.query = _query_;
    }
    const _includeCodeAccounts_ = json["includeCodeAccounts"] ?? json["include_code_accounts"];
    if (_includeCodeAccounts_) {
      msg.includeCodeAccounts = _includeCodeAccounts_;
    }
    return msg;
  }
};
export const PersonsFindByTitleResponseJSON = {
  /**
   * Serializes PersonsFindByTitleResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(PersonsFindByTitleResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes PersonsFindByTitleResponse from JSON.
   */
  decode: function(json) {
    return PersonsFindByTitleResponseJSON._readMessage(
      PersonsFindByTitleResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsFindByTitleResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      people: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.people?.length) {
      json["people"] = msg.people.map(protoAtoms.PersonJSON._writeMessage);
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _people_ = json["people"];
    if (_people_) {
      for (const item of _people_) {
        const m = protoAtoms.PersonJSON.initialize();
        protoAtoms.PersonJSON._readMessage(m, item);
        msg.people.push(m);
      }
    }
    return msg;
  }
};
export const DepersonalizePayloadJSON = {
  /**
   * Serializes DepersonalizePayload to JSON.
   */
  encode: function(_msg) {
    return "{}";
  },
  /**
   * Deserializes DepersonalizePayload from JSON.
   */
  decode: function(_json) {
    return {};
  },
  /**
   * Initializes DepersonalizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(_msg) {
    return {};
  },
  /**
   * @private
   */
  _readMessage: function(msg, _json) {
    return msg;
  }
};
export const PersonsGetMajsoulNicknamesPayloadJSON = {
  /**
   * Serializes PersonsGetMajsoulNicknamesPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsGetMajsoulNicknamesPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsGetMajsoulNicknamesPayload from JSON.
   */
  decode: function(json) {
    return PersonsGetMajsoulNicknamesPayloadJSON._readMessage(
      PersonsGetMajsoulNicknamesPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsGetMajsoulNicknamesPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      ids: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.ids?.length) {
      json["ids"] = msg.ids;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _ids_ = json["ids"];
    if (_ids_) {
      msg.ids = _ids_.map(protoscript.parseNumber);
    }
    return msg;
  }
};
export const PersonsGetMajsoulNicknamesResponseJSON = {
  /**
   * Serializes PersonsGetMajsoulNicknamesResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsGetMajsoulNicknamesResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsGetMajsoulNicknamesResponse from JSON.
   */
  decode: function(json) {
    return PersonsGetMajsoulNicknamesResponseJSON._readMessage(
      PersonsGetMajsoulNicknamesResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsGetMajsoulNicknamesResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      mapping: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.mapping?.length) {
      json["mapping"] = msg.mapping.map(
        protoAtoms.MajsoulPersonMappingJSON._writeMessage
      );
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _mapping_ = json["mapping"];
    if (_mapping_) {
      for (const item of _mapping_) {
        const m = protoAtoms.MajsoulPersonMappingJSON.initialize();
        protoAtoms.MajsoulPersonMappingJSON._readMessage(m, item);
        msg.mapping.push(m);
      }
    }
    return msg;
  }
};
export const PersonsGetNotificationsSettingsPayloadJSON = {
  /**
   * Serializes PersonsGetNotificationsSettingsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsGetNotificationsSettingsPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsGetNotificationsSettingsPayload from JSON.
   */
  decode: function(json) {
    return PersonsGetNotificationsSettingsPayloadJSON._readMessage(
      PersonsGetNotificationsSettingsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsGetNotificationsSettingsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    return msg;
  }
};
export const PersonsGetNotificationsSettingsResponseJSON = {
  /**
   * Serializes PersonsGetNotificationsSettingsResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsGetNotificationsSettingsResponseJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsGetNotificationsSettingsResponse from JSON.
   */
  decode: function(json) {
    return PersonsGetNotificationsSettingsResponseJSON._readMessage(
      PersonsGetNotificationsSettingsResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsGetNotificationsSettingsResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      telegramId: "",
      notifications: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.telegramId) {
      json["telegramId"] = msg.telegramId;
    }
    if (msg.notifications) {
      json["notifications"] = msg.notifications;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _telegramId_ = json["telegramId"] ?? json["telegram_id"];
    if (_telegramId_) {
      msg.telegramId = _telegramId_;
    }
    const _notifications_ = json["notifications"];
    if (_notifications_) {
      msg.notifications = _notifications_;
    }
    return msg;
  }
};
export const PersonsSetNotificationsSettingsPayloadJSON = {
  /**
   * Serializes PersonsSetNotificationsSettingsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(
      PersonsSetNotificationsSettingsPayloadJSON._writeMessage(msg)
    );
  },
  /**
   * Deserializes PersonsSetNotificationsSettingsPayload from JSON.
   */
  decode: function(json) {
    return PersonsSetNotificationsSettingsPayloadJSON._readMessage(
      PersonsSetNotificationsSettingsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes PersonsSetNotificationsSettingsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      personId: 0,
      telegramId: "",
      notifications: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.telegramId) {
      json["telegramId"] = msg.telegramId;
    }
    if (msg.notifications) {
      json["notifications"] = msg.notifications;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _telegramId_ = json["telegramId"] ?? json["telegram_id"];
    if (_telegramId_) {
      msg.telegramId = _telegramId_;
    }
    const _notifications_ = json["notifications"];
    if (_notifications_) {
      msg.notifications = _notifications_;
    }
    return msg;
  }
};
export const OnlineShopItemJSON = {
  /**
   * Serializes OnlineShopItem to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineShopItemJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineShopItem from JSON.
   */
  decode: function(json) {
    return OnlineShopItemJSON._readMessage(
      OnlineShopItemJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineShopItem with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      kind: "",
      price: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.kind) {
      json["kind"] = msg.kind;
    }
    if (msg.price) {
      json["price"] = msg.price;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = _id_;
    }
    const _kind_ = json["kind"];
    if (_kind_) {
      msg.kind = _kind_;
    }
    const _price_ = json["price"];
    if (_price_) {
      msg.price = protoscript.parseNumber(_price_);
    }
    return msg;
  }
};
export const OnlineShopCollectionJSON = {
  /**
   * Serializes OnlineShopCollection to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineShopCollectionJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineShopCollection from JSON.
   */
  decode: function(json) {
    return OnlineShopCollectionJSON._readMessage(
      OnlineShopCollectionJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineShopCollection with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      items: [],
      ownedItemIds: [],
      selectedItemIds: [],
      gems: 0,
      magicToolOffers: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.items?.length) {
      json["items"] = msg.items.map(OnlineShopItemJSON._writeMessage);
    }
    if (msg.ownedItemIds?.length) {
      json["ownedItemIds"] = msg.ownedItemIds;
    }
    if (msg.selectedItemIds?.length) {
      json["selectedItemIds"] = msg.selectedItemIds;
    }
    if (msg.gems) {
      json["gems"] = msg.gems;
    }
    if (msg.magicToolOffers?.length) {
      json["magicToolOffers"] = msg.magicToolOffers.map(
        OnlineMagicToolOfferJSON._writeMessage
      );
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _items_ = json["items"];
    if (_items_) {
      for (const item of _items_) {
        const m = OnlineShopItemJSON.initialize();
        OnlineShopItemJSON._readMessage(m, item);
        msg.items.push(m);
      }
    }
    const _ownedItemIds_ = json["ownedItemIds"] ?? json["owned_item_ids"];
    if (_ownedItemIds_) {
      msg.ownedItemIds = _ownedItemIds_;
    }
    const _selectedItemIds_ = json["selectedItemIds"] ?? json["selected_item_ids"];
    if (_selectedItemIds_) {
      msg.selectedItemIds = _selectedItemIds_;
    }
    const _gems_ = json["gems"];
    if (_gems_) {
      msg.gems = protoscript.parseNumber(_gems_);
    }
    const _magicToolOffers_ = json["magicToolOffers"] ?? json["magic_tool_offers"];
    if (_magicToolOffers_) {
      for (const item of _magicToolOffers_) {
        const m = OnlineMagicToolOfferJSON.initialize();
        OnlineMagicToolOfferJSON._readMessage(m, item);
        msg.magicToolOffers.push(m);
      }
    }
    return msg;
  }
};
export const OnlineMagicToolOfferJSON = {
  /**
   * Serializes OnlineMagicToolOffer to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMagicToolOfferJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMagicToolOffer from JSON.
   */
  decode: function(json) {
    return OnlineMagicToolOfferJSON._readMessage(
      OnlineMagicToolOfferJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMagicToolOffer with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: "",
      price: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.price) {
      json["price"] = msg.price;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = _id_;
    }
    const _price_ = json["price"];
    if (_price_) {
      msg.price = protoscript.parseNumber(_price_);
    }
    return msg;
  }
};
export const BuyOnlineMagicToolPayloadJSON = {
  /**
   * Serializes BuyOnlineMagicToolPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(BuyOnlineMagicToolPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes BuyOnlineMagicToolPayload from JSON.
   */
  decode: function(json) {
    return BuyOnlineMagicToolPayloadJSON._readMessage(
      BuyOnlineMagicToolPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes BuyOnlineMagicToolPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      itemId: "",
      requestId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.itemId) {
      json["itemId"] = msg.itemId;
    }
    if (msg.requestId) {
      json["requestId"] = msg.requestId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _itemId_ = json["itemId"] ?? json["item_id"];
    if (_itemId_) {
      msg.itemId = _itemId_;
    }
    const _requestId_ = json["requestId"] ?? json["request_id"];
    if (_requestId_) {
      msg.requestId = _requestId_;
    }
    return msg;
  }
};
export const OnlineMagicToolResultJSON = {
  /**
   * Serializes OnlineMagicToolResult to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMagicToolResultJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMagicToolResult from JSON.
   */
  decode: function(json) {
    return OnlineMagicToolResultJSON._readMessage(
      OnlineMagicToolResultJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMagicToolResult with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      account: OnlineAccountJSON.initialize(),
      collection: OnlineCharacterCollectionJSON.initialize(),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.account) {
      const _account_ = OnlineAccountJSON._writeMessage(msg.account);
      if (Object.keys(_account_).length > 0) {
        json["account"] = _account_;
      }
    }
    if (msg.collection) {
      const _collection_ = OnlineCharacterCollectionJSON._writeMessage(
        msg.collection
      );
      if (Object.keys(_collection_).length > 0) {
        json["collection"] = _collection_;
      }
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _account_ = json["account"];
    if (_account_) {
      OnlineAccountJSON._readMessage(msg.account, _account_);
    }
    const _collection_ = json["collection"];
    if (_collection_) {
      OnlineCharacterCollectionJSON._readMessage(msg.collection, _collection_);
    }
    return msg;
  }
};
export const BuyOnlineShopItemPayloadJSON = {
  /**
   * Serializes BuyOnlineShopItemPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(BuyOnlineShopItemPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes BuyOnlineShopItemPayload from JSON.
   */
  decode: function(json) {
    return BuyOnlineShopItemPayloadJSON._readMessage(
      BuyOnlineShopItemPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes BuyOnlineShopItemPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      itemId: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.itemId) {
      json["itemId"] = msg.itemId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _itemId_ = json["itemId"] ?? json["item_id"];
    if (_itemId_) {
      msg.itemId = _itemId_;
    }
    return msg;
  }
};
export const SelectOnlineShopItemsPayloadJSON = {
  /**
   * Serializes SelectOnlineShopItemsPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SelectOnlineShopItemsPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes SelectOnlineShopItemsPayload from JSON.
   */
  decode: function(json) {
    return SelectOnlineShopItemsPayloadJSON._readMessage(
      SelectOnlineShopItemsPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SelectOnlineShopItemsPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      kind: "",
      itemIds: [],
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.kind) {
      json["kind"] = msg.kind;
    }
    if (msg.itemIds?.length) {
      json["itemIds"] = msg.itemIds;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _kind_ = json["kind"];
    if (_kind_) {
      msg.kind = _kind_;
    }
    const _itemIds_ = json["itemIds"] ?? json["item_ids"];
    if (_itemIds_) {
      msg.itemIds = _itemIds_;
    }
    return msg;
  }
};
export const DeliverTournamentPrizePayloadJSON = {
  /**
   * Serializes DeliverTournamentPrizePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(DeliverTournamentPrizePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes DeliverTournamentPrizePayload from JSON.
   */
  decode: function(json) {
    return DeliverTournamentPrizePayloadJSON._readMessage(
      DeliverTournamentPrizePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes DeliverTournamentPrizePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      eventId: 0,
      place: 0,
      personId: 0,
      eventTitle: "",
      resources: OnlineMessageResourcesJSON.initialize(),
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.eventId) {
      json["eventId"] = msg.eventId;
    }
    if (msg.place) {
      json["place"] = msg.place;
    }
    if (msg.personId) {
      json["personId"] = msg.personId;
    }
    if (msg.eventTitle) {
      json["eventTitle"] = msg.eventTitle;
    }
    if (msg.resources) {
      const _resources_ = OnlineMessageResourcesJSON._writeMessage(
        msg.resources
      );
      if (Object.keys(_resources_).length > 0) {
        json["resources"] = _resources_;
      }
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _eventId_ = json["eventId"] ?? json["event_id"];
    if (_eventId_) {
      msg.eventId = protoscript.parseNumber(_eventId_);
    }
    const _place_ = json["place"];
    if (_place_) {
      msg.place = protoscript.parseNumber(_place_);
    }
    const _personId_ = json["personId"] ?? json["person_id"];
    if (_personId_) {
      msg.personId = protoscript.parseNumber(_personId_);
    }
    const _eventTitle_ = json["eventTitle"] ?? json["event_title"];
    if (_eventTitle_) {
      msg.eventTitle = _eventTitle_;
    }
    const _resources_ = json["resources"];
    if (_resources_) {
      OnlineMessageResourcesJSON._readMessage(msg.resources, _resources_);
    }
    return msg;
  }
};
export const OnlineMessageResourcesJSON = {
  /**
   * Serializes OnlineMessageResources to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMessageResourcesJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMessageResources from JSON.
   */
  decode: function(json) {
    return OnlineMessageResourcesJSON._readMessage(
      OnlineMessageResourcesJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMessageResources with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      coins: 0,
      gems: 0,
      silverTickets: 0,
      goldTickets: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.coins) {
      json["coins"] = msg.coins;
    }
    if (msg.gems) {
      json["gems"] = msg.gems;
    }
    if (msg.silverTickets) {
      json["silverTickets"] = msg.silverTickets;
    }
    if (msg.goldTickets) {
      json["goldTickets"] = msg.goldTickets;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _coins_ = json["coins"];
    if (_coins_) {
      msg.coins = protoscript.parseNumber(_coins_);
    }
    const _gems_ = json["gems"];
    if (_gems_) {
      msg.gems = protoscript.parseNumber(_gems_);
    }
    const _silverTickets_ = json["silverTickets"] ?? json["silver_tickets"];
    if (_silverTickets_) {
      msg.silverTickets = protoscript.parseNumber(_silverTickets_);
    }
    const _goldTickets_ = json["goldTickets"] ?? json["gold_tickets"];
    if (_goldTickets_) {
      msg.goldTickets = protoscript.parseNumber(_goldTickets_);
    }
    return msg;
  }
};
export const OnlineMessageJSON = {
  /**
   * Serializes OnlineMessage to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMessageJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMessage from JSON.
   */
  decode: function(json) {
    return OnlineMessageJSON._readMessage(
      OnlineMessageJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMessage with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      id: 0,
      subject: "",
      body: "",
      sentAt: "",
      resources: OnlineMessageResourcesJSON.initialize(),
      read: false,
      claimed: false,
      recipientCount: 0,
      preview: "",
      expiresAt: "",
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.id) {
      json["id"] = msg.id;
    }
    if (msg.subject) {
      json["subject"] = msg.subject;
    }
    if (msg.body) {
      json["body"] = msg.body;
    }
    if (msg.sentAt) {
      json["sentAt"] = msg.sentAt;
    }
    if (msg.resources) {
      const _resources_ = OnlineMessageResourcesJSON._writeMessage(
        msg.resources
      );
      if (Object.keys(_resources_).length > 0) {
        json["resources"] = _resources_;
      }
    }
    if (msg.read) {
      json["read"] = msg.read;
    }
    if (msg.claimed) {
      json["claimed"] = msg.claimed;
    }
    if (msg.recipientCount) {
      json["recipientCount"] = msg.recipientCount;
    }
    if (msg.preview) {
      json["preview"] = msg.preview;
    }
    if (msg.expiresAt) {
      json["expiresAt"] = msg.expiresAt;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _id_ = json["id"];
    if (_id_) {
      msg.id = protoscript.parseNumber(_id_);
    }
    const _subject_ = json["subject"];
    if (_subject_) {
      msg.subject = _subject_;
    }
    const _body_ = json["body"];
    if (_body_) {
      msg.body = _body_;
    }
    const _sentAt_ = json["sentAt"] ?? json["sent_at"];
    if (_sentAt_) {
      msg.sentAt = _sentAt_;
    }
    const _resources_ = json["resources"];
    if (_resources_) {
      OnlineMessageResourcesJSON._readMessage(msg.resources, _resources_);
    }
    const _read_ = json["read"];
    if (_read_) {
      msg.read = _read_;
    }
    const _claimed_ = json["claimed"];
    if (_claimed_) {
      msg.claimed = _claimed_;
    }
    const _recipientCount_ = json["recipientCount"] ?? json["recipient_count"];
    if (_recipientCount_) {
      msg.recipientCount = protoscript.parseNumber(_recipientCount_);
    }
    const _preview_ = json["preview"];
    if (_preview_) {
      msg.preview = _preview_;
    }
    const _expiresAt_ = json["expiresAt"] ?? json["expires_at"];
    if (_expiresAt_) {
      msg.expiresAt = _expiresAt_;
    }
    return msg;
  }
};
export const OnlineMessageRequestJSON = {
  /**
   * Serializes OnlineMessageRequest to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMessageRequestJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMessageRequest from JSON.
   */
  decode: function(json) {
    return OnlineMessageRequestJSON._readMessage(
      OnlineMessageRequestJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMessageRequest with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      messageId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.messageId) {
      json["messageId"] = msg.messageId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _messageId_ = json["messageId"] ?? json["message_id"];
    if (_messageId_) {
      msg.messageId = protoscript.parseNumber(_messageId_);
    }
    return msg;
  }
};
export const OnlineMessagesPayloadJSON = {
  /**
   * Serializes OnlineMessagesPayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMessagesPayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMessagesPayload from JSON.
   */
  decode: function(json) {
    return OnlineMessagesPayloadJSON._readMessage(
      OnlineMessagesPayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMessagesPayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      beforeId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.beforeId) {
      json["beforeId"] = msg.beforeId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _beforeId_ = json["beforeId"] ?? json["before_id"];
    if (_beforeId_) {
      msg.beforeId = protoscript.parseNumber(_beforeId_);
    }
    return msg;
  }
};
export const OnlineMessagesResponseJSON = {
  /**
   * Serializes OnlineMessagesResponse to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineMessagesResponseJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineMessagesResponse from JSON.
   */
  decode: function(json) {
    return OnlineMessagesResponseJSON._readMessage(
      OnlineMessagesResponseJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineMessagesResponse with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      messages: [],
      nextBeforeId: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.messages?.length) {
      json["messages"] = msg.messages.map(OnlineMessageJSON._writeMessage);
    }
    if (msg.nextBeforeId) {
      json["nextBeforeId"] = msg.nextBeforeId;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _messages_ = json["messages"];
    if (_messages_) {
      for (const item of _messages_) {
        const m = OnlineMessageJSON.initialize();
        OnlineMessageJSON._readMessage(m, item);
        msg.messages.push(m);
      }
    }
    const _nextBeforeId_ = json["nextBeforeId"] ?? json["next_before_id"];
    if (_nextBeforeId_) {
      msg.nextBeforeId = protoscript.parseNumber(_nextBeforeId_);
    }
    return msg;
  }
};
export const OnlineUnreadCountJSON = {
  /**
   * Serializes OnlineUnreadCount to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(OnlineUnreadCountJSON._writeMessage(msg));
  },
  /**
   * Deserializes OnlineUnreadCount from JSON.
   */
  decode: function(json) {
    return OnlineUnreadCountJSON._readMessage(
      OnlineUnreadCountJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes OnlineUnreadCount with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      count: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.count) {
      json["count"] = msg.count;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _count_ = json["count"];
    if (_count_) {
      msg.count = protoscript.parseNumber(_count_);
    }
    return msg;
  }
};
export const SendOnlineMessagePayloadJSON = {
  /**
   * Serializes SendOnlineMessagePayload to JSON.
   */
  encode: function(msg) {
    return JSON.stringify(SendOnlineMessagePayloadJSON._writeMessage(msg));
  },
  /**
   * Deserializes SendOnlineMessagePayload from JSON.
   */
  decode: function(json) {
    return SendOnlineMessagePayloadJSON._readMessage(
      SendOnlineMessagePayloadJSON.initialize(),
      JSON.parse(json)
    );
  },
  /**
   * Initializes SendOnlineMessagePayload with all fields set to their default value.
   */
  initialize: function(msg) {
    return {
      requestId: "",
      subject: "",
      body: "",
      resources: OnlineMessageResourcesJSON.initialize(),
      expiresInDays: 0,
      ...msg
    };
  },
  /**
   * @private
   */
  _writeMessage: function(msg) {
    const json = {};
    if (msg.requestId) {
      json["requestId"] = msg.requestId;
    }
    if (msg.subject) {
      json["subject"] = msg.subject;
    }
    if (msg.body) {
      json["body"] = msg.body;
    }
    if (msg.resources) {
      const _resources_ = OnlineMessageResourcesJSON._writeMessage(
        msg.resources
      );
      if (Object.keys(_resources_).length > 0) {
        json["resources"] = _resources_;
      }
    }
    if (msg.expiresInDays) {
      json["expiresInDays"] = msg.expiresInDays;
    }
    return json;
  },
  /**
   * @private
   */
  _readMessage: function(msg, json) {
    const _requestId_ = json["requestId"] ?? json["request_id"];
    if (_requestId_) {
      msg.requestId = _requestId_;
    }
    const _subject_ = json["subject"];
    if (_subject_) {
      msg.subject = _subject_;
    }
    const _body_ = json["body"];
    if (_body_) {
      msg.body = _body_;
    }
    const _resources_ = json["resources"];
    if (_resources_) {
      OnlineMessageResourcesJSON._readMessage(msg.resources, _resources_);
    }
    const _expiresInDays_ = json["expiresInDays"] ?? json["expires_in_days"];
    if (_expiresInDays_) {
      msg.expiresInDays = protoscript.parseNumber(_expiresInDays_);
    }
    return msg;
  }
};
