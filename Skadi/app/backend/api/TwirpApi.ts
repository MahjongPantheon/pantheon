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
  GetMyEvents,
  GetGamingRatings,
  GetGamingProfile,
  ClaimGamingAchievement,
} from 'tsclients/proto/mimir.pb';
import {
  GetOnlineMessages,
  OpenOnlineMessage,
  ClaimOnlineMessage,
  Authorize,
  GetOnlineAccount,
  CompleteOnlineWelcome,
  RefillOnlineCoins,
  GetOnlineCharacters,
  GetOnlineShop,
  BuyOnlineShopItem,
  BuyOnlineMagicTool,
  type BuyOnlineMagicToolPayload,
  SelectOnlineShopItems,
  GetPlayerCharacters,
  BuyOnlineTicket,
  SpendOnlineTicket,
  SelectOnlineCharacter,
  UnlockOnlineOutfit,
  SelectOnlineOutfit,
  ContributeOnlineOutfit,
  type ContributeOnlineOutfitPayload,
  type OnlineTicketRequest,
  GetPersonalInfo,
  QuickAuthorize,
  RegisterCodeAccount,
  AuthorizeCodePhrase,
  Me,
  DeclineOnlineCharacterChallenge,
  AcknowledgeOnlineCharacterChallenge,
} from 'tsclients/proto/frey.pb';
import { ClientConfiguration } from 'twirpscript';
import { env } from '../../env';
import { PersonEx } from 'tsclients/proto/atoms.pb';
import { guestName, guestCharacter, isGuestId } from '../../../../Common/guests';
import { fetchWithBackoff, retryableRpc } from '../../../../Common/httpRetry';
import { guestSession } from './guestSession';

// Skadi's profile titles are the online names used throughout chat and gameplay.
const onlineProfile = (person: PersonEx) => ({
  ...person,
  title: person.nickname?.length ? person.nickname : guestName,
});

export class TwirpApi {
  getOnlineMessages(beforeId = 0) {
    return GetOnlineMessages({ beforeId }, this._clientConfFrey);
  }
  openOnlineMessage(messageId: number) {
    return OpenOnlineMessage({ messageId }, this._clientConfFrey);
  }
  claimOnlineMessage(messageId: number) {
    return ClaimOnlineMessage({ messageId }, this._clientConfFrey);
  }
  private _authToken: string | null = null;
  private _personId: string | null = null;
  private _eventId: string | null = null;
  private readonly _clientConfMimir: ClientConfiguration = {
    prefix: '/v2',
  };
  private readonly _clientConfFrey: ClientConfiguration = {
    prefix: '/v2',
  };
  private readonly _clientConfHugin: ClientConfiguration = {
    prefix: '/v2',
  };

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
      const requestHeaders = new Headers(headers);
      return fetchWithBackoff(
        () =>
          fetch(url, {
            ...opts,
            body: opts.body instanceof Uint8Array ? new Uint8Array(opts.body) : opts.body,
            headers: requestHeaders,
            signal: AbortSignal.timeout(10_000),
          }),
        retryableRpc(url)
      ).then((resp) => {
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
                    source: 'Skadi [twirp]',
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

  quickAuthorize() {
    if (!this._personId || !this._authToken) {
      return Promise.reject();
    }
    if (isGuestId(Number(this._personId)))
      return guestSession(Number(this._personId), this._authToken).then(() => true);
    return QuickAuthorize(
      {
        personId: parseInt(this._personId, 10),
        authToken: this._authToken,
      },
      this._clientConfFrey
    ).then((v) => v.authSuccess);
  }

  authorize(email: string, password: string) {
    return Authorize({ email, password }, this._clientConfFrey);
  }

  authorizeGuest(personId = 0, authToken = '') {
    return guestSession(personId, authToken);
  }

  registerCodeAccount(username: string) {
    return RegisterCodeAccount({ username }, this._clientConfFrey);
  }

  authorizeCodePhrase(passphrase: string) {
    return AuthorizeCodePhrase({ passphrase }, this._clientConfFrey);
  }

  getLoginIdentity() {
    return Me({}, this._clientConfFrey);
  }

  getPersonalInfo(personId: number) {
    if (isGuestId(personId))
      return Promise.resolve(
        PersonEx.initialize({ id: personId, title: guestName, nickname: guestName })
      );
    return GetPersonalInfo({ ids: [personId] }, this._clientConfFrey).then(
      (resp) => resp.people[0] && onlineProfile(resp.people[0])
    );
  }

  async getPlayersInfo(ids: number[]) {
    const guests = ids.filter(isGuestId).map((id) => ({
      ...PersonEx.initialize({ id, title: guestName, nickname: guestName }),
      characterId: guestCharacter,
      onlineRating: undefined,
    }));
    ids = ids.filter((id) => id > 0);
    if (!ids.length) return guests;
    const [people, ratings, characters] = await Promise.all([
      GetPersonalInfo({ ids }, this._clientConfFrey),
      GetGamingRatings({ personIds: ids }, this._clientConfMimir),
      GetPlayerCharacters({ personIds: ids }, this._clientConfFrey),
    ]);
    return [
      ...guests,
      ...people.people.map((person) => {
        const character = characters.players.find((player) => player.personId === person.id);
        return {
          ...onlineProfile(person),
          onlineRating: ratings.ratings.find((rating) => rating.personId === person.id),
          characterId: character
            ? character.characterId + (character.bondOutfit ? '_bond' : '')
            : undefined,
        };
      }),
    ];
  }

  getMyEvents() {
    return GetMyEvents({}, this._clientConfMimir);
  }

  async getOnlineAccount() {
    const [account, ratings] = await Promise.all([
      GetOnlineAccount({}, this._clientConfFrey),
      GetGamingRatings({ personIds: [Number(this._personId)] }, this._clientConfMimir),
    ]);
    return { ...account, rating: ratings.ratings[0] };
  }

  completeOnlineWelcome() {
    return CompleteOnlineWelcome({}, this._clientConfFrey);
  }

  getGamingProfile() {
    return GetGamingProfile({}, this._clientConfMimir);
  }

  claimGamingAchievement(achievementId: string) {
    return ClaimGamingAchievement({ achievementId }, this._clientConfMimir);
  }

  refillOnlineCoins() {
    return RefillOnlineCoins({}, this._clientConfFrey);
  }

  getOnlineShop() {
    return GetOnlineShop({}, this._clientConfFrey);
  }

  buyOnlineShopItem(itemId: string) {
    return BuyOnlineShopItem({ itemId }, this._clientConfFrey);
  }

  buyOnlineMagicTool(request: BuyOnlineMagicToolPayload) {
    return BuyOnlineMagicTool(request, this._clientConfFrey);
  }

  selectOnlineShopItems(kind: string, itemIds: string[]) {
    return SelectOnlineShopItems({ kind, itemIds }, this._clientConfFrey);
  }

  getOnlineCharacters() {
    return GetOnlineCharacters({}, this._clientConfFrey);
  }

  buyOnlineTicket(request: OnlineTicketRequest) {
    return BuyOnlineTicket(request, this._clientConfFrey);
  }

  spendOnlineTicket(request: OnlineTicketRequest) {
    return SpendOnlineTicket(request, this._clientConfFrey);
  }
  declineCharacterChallenge(challengeId: string) {
    return DeclineOnlineCharacterChallenge({ challengeId }, this._clientConfFrey);
  }
  acknowledgeCharacterChallenge(challengeId: string) {
    return AcknowledgeOnlineCharacterChallenge({ challengeId }, this._clientConfFrey);
  }

  selectOnlineCharacter(characterId: string) {
    return SelectOnlineCharacter({ characterId }, this._clientConfFrey);
  }

  unlockOnlineOutfit(characterId: string) {
    return UnlockOnlineOutfit({ characterId }, this._clientConfFrey);
  }

  selectOnlineOutfit(characterId: string, bondOutfit: boolean) {
    return SelectOnlineOutfit({ characterId, bondOutfit }, this._clientConfFrey);
  }

  contributeOnlineOutfit(request: ContributeOnlineOutfitPayload) {
    return ContributeOnlineOutfit(request, this._clientConfFrey);
  }
}
