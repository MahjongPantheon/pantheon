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

import { magicToolIds, type MagicToolId, type ShopTab } from '../../../../Common/shop';
import { applyShopSelection, resetShopSelection } from '../settings/shopSelection';
import { i18n } from '../../i18n';
import { characterName } from '../../i18n/characters';
import { PlatformType, type MyEvent } from 'tsclients/proto/atoms.pb';
import type { GamingProfile } from 'tsclients/proto/mimir.pb';
import {
  type OnlineAccount,
  type OnlineMessage,
  type OnlineShopCollection,
  type BuyOnlineMagicToolPayload,
  type OnlineTicketRequest,
  type OnlineTicketType,
  type ContributeOnlineOutfitPayload,
  type OnlineCharacterChallenge,
  OnlineCharacterCollection,
} from 'tsclients/proto/frey.pb';
import type { TwirpApi } from '../../backend/api';
import type { ClientStore } from '../../backend/store';
import type { Storage } from '../../../../Common/storage';
import { spectatorSocket } from '../../watch/api';
import { spectatorMatchPattern, type SpectatorGame } from '../../../../Common/spectator';
import { replayIdPattern } from '../../../../Common/replay/model';
import type { Tenhou6File } from '../../../../Common/replay/encode';
import { outfitCharacter } from '../overlay/characters/playerCharacter';
import { guestName, guestCharacter, isGuestId } from '../../../../Common/guests';
import { readGuestSession, saveGuestSession } from '../../backend/util/guest';
import { isMobileDevice } from '../../platform';
import { zenMode } from '../settings/zenMode';
import { PopupErrors } from './PopupErrors';
import { welcomeMessage, welcomeMessageCount } from './welcome';
import { sortLobbyPlayers, type LobbyOnlinePlayer } from '../../../../Common/lobbyModeration';

export type MenuScreen =
  | 'welcome'
  | 'login'
  | 'register'
  | 'home'
  | 'events'
  | 'lobby'
  | 'friendly'
  | 'watch'
  | 'shop'
  | 'characters'
  | 'profile'
  | 'messages'
  | 'draw-result'
  | OnlineTicketType;
export type TicketAction = { operation: 'buy' | 'spend'; request: OnlineTicketRequest };
type HistorySummary = { players: Array<{ name: string; score: number }>; unavailable: boolean };
type MenuApi = Pick<
  TwirpApi,
  | 'getOnlineMessages'
  | 'openOnlineMessage'
  | 'claimOnlineMessage'
  | 'setCredentials'
  | 'authorize'
  | 'authorizeGuest'
  | 'registerCodeAccount'
  | 'authorizeCodePhrase'
  | 'getLoginIdentity'
  | 'declineCharacterChallenge'
  | 'acknowledgeCharacterChallenge'
  | 'quickAuthorize'
  | 'getMyEvents'
  | 'getOnlineAccount'
  | 'completeOnlineWelcome'
  | 'getGamingProfile'
  | 'claimGamingAchievement'
  | 'getPersonalInfo'
  | 'getOnlineShop'
  | 'buyOnlineShopItem'
  | 'buyOnlineMagicTool'
  | 'selectOnlineShopItems'
  | 'getOnlineCharacters'
  | 'refillOnlineCoins'
  | 'buyOnlineTicket'
  | 'spendOnlineTicket'
  | 'selectOnlineCharacter'
  | 'unlockOnlineOutfit'
  | 'selectOnlineOutfit'
  | 'contributeOnlineOutfit'
>;
type Credentials = Pick<Storage, 'getPersonId' | 'getAuthToken' | 'setPersonId' | 'setAuthToken'>;

/** Application state and server operations, independent of drawing and framework lifecycles. */
export class MenuModel {
  welcomePage = 0;
  welcomeChecking = false;
  welcomeSaving = false;
  welcomeFailed = false;
  welcomeNicknamePending = false;
  private welcomeDestination: 'home' | 'lobby' | 'watch' | 'friendly' = 'home';
  friendlyTarget?: string;
  friendlyLinkCopied = false;
  private friendlyGame = false;
  get friendlyError() {
    switch (this.store.redux.getState().friendlyFailure) {
      case 'full':
        return i18n._t('Room is full');
      case 'busy':
        return i18n._t(
          'Leave your current room or matchmaking queue before joining a friendly match.'
        );
      case 'missing':
        return i18n._t('This friendly room is no longer available.');
      case 'unavailable':
        return i18n._t('Unable to update the friendly room. Please try again.');
      case undefined:
        return '';
    }
  }
  get friendlyLink() {
    const id = this.store.redux.getState().friendlyRoom?.id;
    return id ? new URL('/?friendly=' + id, window.location.origin).href : '';
  }
  openFriendly(roomId?: string) {
    if (!this.authenticated || this.store.redux.getState().currentMatchId || this.waitingForMatch)
      return;
    this.friendlyTarget = roomId;
    this.friendlyLinkCopied = false;
    this.screen = 'friendly';
    this.stopWatch();
    this.connectPlayer();
    this.store.dispatch({ type: 'EGRESS_FRIENDLY_ROOM', payload: { roomId } });
    this.changed();
  }
  readyFriendly() {
    const state = this.store.redux.getState(),
      room = state.friendlyRoom;
    const own = room?.players.find((player) => player?.id === this.credentials.getPersonId());
    if (
      !own ||
      !room ||
      room.status !== 'waiting' ||
      state.friendlyPending ||
      !state.connection?.connected
    )
      return;
    this.store.dispatch({
      type: 'EGRESS_FRIENDLY_READY',
      payload: { roomId: room.id, ready: !own.ready },
    });
  }
  startFriendly() {
    const state = this.store.redux.getState(),
      room = state.friendlyRoom;
    if (
      !room ||
      room.ownerId !== this.credentials.getPersonId() ||
      room.status !== 'waiting' ||
      state.friendlyPending ||
      !state.connection?.connected ||
      !room.players.every((player) => player?.ready)
    )
      return;
    this.store.dispatch({ type: 'EGRESS_FRIENDLY_START', payload: { roomId: room.id } });
  }
  setFriendlyBot(slot: number, bot: boolean) {
    const state = this.store.redux.getState(),
      room = state.friendlyRoom;
    if (
      !room ||
      room.ownerId !== this.credentials.getPersonId() ||
      room.status !== 'waiting' ||
      state.friendlyPending ||
      !state.connection?.connected ||
      !room.players.some((player) => player?.id === this.credentials.getPersonId()) ||
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot > 3
    )
      return;
    const player = room.players[slot];
    if (bot ? !!player : !player?.bot) return;
    this.store.dispatch({
      type: 'EGRESS_FRIENDLY_BOT',
      payload: { roomId: room.id, slot, bot, botKey: player?.botKey },
    });
  }
  private welcomeWatchLobby = 0;
  get welcomeText() {
    return welcomeMessage(this.welcomePage);
  }

  private finishWelcome() {
    this.welcomeChecking = false;
    this.welcomeFailed = false;
    this.screen = this.welcomeDestination;
    if (this.screen === 'watch') this.openWatch(this.welcomeWatchLobby);
    else if (this.screen === 'lobby') this.pollLobbyGames();
    this.changed();
  }

  async advanceWelcome(page: number) {
    if (
      this.disposed ||
      this.screen !== 'welcome' ||
      this.guest ||
      this.welcomeChecking ||
      this.welcomeSaving ||
      this.welcomeNicknamePending ||
      page !== this.welcomePage
    )
      return;
    if (page + 1 < welcomeMessageCount && page !== 1) {
      this.welcomePage++;
      this.changed();
      return;
    }
    this.welcomeSaving = true;
    this.welcomeFailed = false;
    this.error = '';
    this.changed();
    const personId = this.credentials.getPersonId();
    try {
      if (page === 1) {
        const identity = await this.api.getLoginIdentity();
        if (this.disposed || !this.authenticated || personId !== this.credentials.getPersonId())
          return;
        this.codeAccount = identity.codeAccount;
        this.registeredAccount = !identity.codeAccount && !!identity.email;
        this.welcomeNicknamePending = this.canChangeNickname;
        if (!this.welcomeNicknamePending) this.welcomePage++;
        return;
      }
      await this.api.completeOnlineWelcome();
      ++this.accountRevision;
      const account = await this.api.getOnlineAccount();
      if (this.disposed || !this.authenticated || personId !== this.credentials.getPersonId())
        return;
      this.account = account;
      this.finishWelcome();
    } catch {
      if (!this.disposed && personId === this.credentials.getPersonId()) {
        this.welcomeFailed = true;
        this.error = () =>
          page === 1
            ? i18n._t('Unable to load your welcome story. Please try again.')
            : i18n._t('Unable to save your welcome story. Click to try again.');
      }
    } finally {
      this.welcomeSaving = false;
      this.changed();
    }
  }
  completeWelcomeNickname() {
    if (this.disposed || this.screen !== 'welcome' || !this.welcomeNicknamePending) return;
    this.welcomeNicknamePending = false;
    this.welcomePage++;
    this.changed();
  }
  onlinePlayersOpen = false;
  private onlinePlayersTimer?: ReturnType<typeof setTimeout>;
  private sortedLobbyPlayers?: {
    players: LobbyOnlinePlayer[];
    locale: string;
    sorted: LobbyOnlinePlayer[];
  };
  get canModerateLobby() {
    const state = this.store.redux.getState();
    return (
      this.currentLobby > 0 &&
      state.lobbyChatModeration?.lobby === this.currentLobby &&
      state.lobbyChatModeration.canModerate
    );
  }
  get onlinePlayers() {
    const data = this.store.redux.getState().lobbyOnlinePlayers;
    if (data?.lobby !== this.currentLobby) return [];
    if (
      this.sortedLobbyPlayers?.players !== data.players ||
      this.sortedLobbyPlayers.locale !== i18n.locale
    )
      this.sortedLobbyPlayers = {
        players: data.players,
        locale: i18n.locale,
        sorted: sortLobbyPlayers(data.players, i18n.locale),
      };
    return this.sortedLobbyPlayers.sorted;
  }
  toggleOnlinePlayers() {
    if (this.onlinePlayersOpen) {
      this.closeOnlinePlayers();
      return;
    }
    if (!this.canModerateLobby || this.screen !== 'lobby') return;
    this.onlinePlayersOpen = true;
    const refresh = () => {
      if (
        !this.onlinePlayersOpen ||
        this.screen !== 'lobby' ||
        !this.canModerateLobby ||
        this.disposed
      )
        return;
      this.refreshOnlinePlayers();
      this.onlinePlayersTimer = setTimeout(refresh, 5000);
    };
    refresh();
    this.changed();
  }
  closeOnlinePlayers() {
    this.onlinePlayersOpen = false;
    clearTimeout(this.onlinePlayersTimer);
    this.changed();
  }
  refreshOnlinePlayers() {
    const state = this.store.redux.getState();
    if (
      this.onlinePlayersOpen &&
      this.canModerateLobby &&
      !state.lobbyPlayersLoading &&
      !state.lobbyMutePending &&
      state.connection?.connected !== false
    )
      this.store.dispatch({ type: 'EGRESS_LOBBY_PLAYERS', payload: { lobby: this.currentLobby } });
  }
  muteLobbyPlayer(id: number) {
    const player = this.onlinePlayers.find((item) => item.id === id);
    if (
      this.store.redux.getState().connection?.connected === false ||
      !this.canModerateLobby ||
      !this.onlinePlayersOpen ||
      !player ||
      this.store.redux.getState().lobbyMutePending
    )
      return;
    this.store.dispatch({
      type: 'EGRESS_LOBBY_MUTE',
      payload: { lobby: this.currentLobby, personId: id, muted: !player.muted },
    });
  }
  inbox: OnlineMessage[] = [];
  get unreadMessages() {
    return this.inbox.reduce((count, item) => count + (item.read ? 0 : 1), 0);
  }
  inboxLoading = false;
  messageLoading = false;
  selectedMessageId = 0;
  selectedMessage?: OnlineMessage;
  inboxScroll = 0;
  messageScroll = 0;
  private inboxErrorText: string | (() => string) = '';
  get inboxError(): string {
    return typeof this.inboxErrorText === 'function' ? this.inboxErrorText() : this.inboxErrorText;
  }
  set inboxError(value: string | (() => string)) {
    this.inboxErrorText = value;
    this.popupErrors.set('inboxError', value);
  }
  private inboxRevision = 0;
  private messageRevision = 0;
  private expirationTimer?: ReturnType<typeof setTimeout>;

  /** Drop cached deliveries at their deadlines without polling for new messages. */
  private expireMessages(missingId?: number) {
    clearTimeout(this.expirationTimer);
    const now = Date.now();
    let next = Infinity;
    this.inbox = this.inbox.filter((item) => {
      if (item.id === missingId) return false;
      if (!item.expiresAt) return true;
      const deadline = Date.parse(item.expiresAt);
      if (deadline <= now) return false;
      next = Math.min(next, deadline);
      return true;
    });
    if (this.selectedMessageId && !this.inbox.some((item) => item.id === this.selectedMessageId)) {
      ++this.messageRevision;
      this.selectedMessageId = 0;
      this.selectedMessage = undefined;
      this.messageLoading = false;
      this.inboxError = '';
      this.messageScroll = 0;
    }
    if (Number.isFinite(next)) {
      // The 30-day choice exceeds the browser's signed 32-bit timer range.
      this.expirationTimer = setTimeout(
        () => this.expireMessages(),
        Math.min(next - now, 2147483647)
      );
    }
    this.changed();
  }

  /** Capture all pages at sign-in. Later deliveries belong to the next session. */
  private async loadInbox() {
    if (this.guest) return;
    const session = this.inboxRevision;
    this.inboxLoading = true;
    const messages: OnlineMessage[] = [];
    let beforeId = 0;
    try {
      do {
        const page = await this.api.getOnlineMessages(beforeId);
        if (session !== this.inboxRevision) return;
        messages.push(...page.messages);
        beforeId = page.nextBeforeId;
      } while (beforeId);
    } catch {
      if (session === this.inboxRevision)
        this.inboxError = () => i18n._t('Unable to load messages. Please try again.');
    } finally {
      if (session === this.inboxRevision) {
        this.inbox = messages;
        this.inboxLoading = false;
        this.expireMessages();
      }
    }
  }

  async openMessage(id: number) {
    if (this.pending || this.guest || !this.authenticated || this.disposed) return;
    const item = this.inbox.find((entry) => entry.id === id);
    if (!item || (this.messageLoading && this.selectedMessageId === id)) return;
    if (item.expiresAt && Date.parse(item.expiresAt) <= Date.now()) {
      this.expireMessages();
      return;
    }
    const session = this.inboxRevision;
    const revision = ++this.messageRevision;
    this.selectedMessageId = id;
    this.messageScroll = 0;
    this.inboxError = '';
    // The list omits bodies. Only the first open marks the delivery read on Frey.
    this.selectedMessage = item.body ? item : undefined;
    this.messageLoading = !this.selectedMessage;
    this.changed();
    if (this.selectedMessage) return;
    try {
      const result = await this.api.openOnlineMessage(id);
      if (session !== this.inboxRevision) return;
      this.inbox = this.inbox.map((entry) => (entry === item ? result : entry));
      this.expireMessages();
      if (revision === this.messageRevision) this.selectedMessage = result;
    } catch (error) {
      if (session !== this.inboxRevision) return;
      if ((error as { code?: string }).code === 'not_found') this.expireMessages(id);
      else if (revision === this.messageRevision)
        this.inboxError = () => i18n._t('Unable to open the message. Please try again.');
    } finally {
      if (revision === this.messageRevision) this.messageLoading = false;
      if (session === this.inboxRevision) this.changed();
    }
  }

  async claimMessage() {
    const selected = this.selectedMessage;
    const session = this.inboxRevision;
    const personId = this.credentials.getPersonId();
    if (
      zenMode() ||
      this.guest ||
      this.pending ||
      !selected ||
      selected.claimed ||
      !this.authenticated ||
      this.disposed
    )
      return;
    if (selected.expiresAt && Date.parse(selected.expiresAt) <= Date.now()) {
      this.expireMessages();
      return;
    }
    this.pending = true;
    ++this.accountRevision;
    ++this.collectionRevision;
    ++this.shopRevision;
    this.inboxError = '';
    this.changed();
    try {
      const result = await this.api.claimOnlineMessage(selected.id);
      if (session !== this.inboxRevision || personId !== this.credentials.getPersonId()) return;
      if (this.selectedMessageId === selected.id) this.selectedMessage = result;
      this.inbox = this.inbox.map((item) => (item.id === selected.id ? result : item));
      this.expireMessages();
      ++this.accountRevision;
      ++this.collectionRevision;
      ++this.shopRevision;
      await Promise.allSettled([
        this.refreshAccount(),
        this.refreshCollection(),
        this.refreshShop(),
      ]);
    } catch (error) {
      if (session !== this.inboxRevision) return;
      if ((error as { code?: string }).code === 'not_found') this.expireMessages(selected.id);
      else
        this.inboxError = () =>
          i18n._t('Unable to claim gifts. Retry safely to recover your resources.');
    } finally {
      this.pending = false;
      this.changed();
    }
  }
  screen: MenuScreen = 'login';
  shop?: OnlineShopCollection;
  shopKind: ShopTab = 'riichiStick';
  shopViewed = '';
  private shopErrorText: string | (() => string) = '';
  get shopError(): string {
    return typeof this.shopErrorText === 'function' ? this.shopErrorText() : this.shopErrorText;
  }
  set shopError(value: string | (() => string)) {
    this.shopErrorText = value;
    this.popupErrors.set('shopError', value);
  }
  shopScroll: Partial<Record<ShopTab, number>> = {};
  magicToolRetry?: BuyOnlineMagicToolPayload;
  private shopRevision = 0;
  navigateBack?: (destination?: MenuScreen) => boolean;
  returnScreen: MenuScreen = 'home';
  private profileReturnScreen: MenuScreen = 'home';
  authenticated = false;
  authenticating = false;
  email = '';
  password = '';
  loginMode: 'email' | 'code' = 'email';
  codePhrase = '';
  username = '';
  issuedPhrase = '';
  codeAccount = false;
  registeredAccount = false;
  get canChangeNickname() {
    return this.authenticated && !this.guest && this.registeredAccount && !this.codeAccount;
  }
  private nicknameRevision = 0;
  pastingPhrase = false;
  forsetiLoginOpen = false;
  embeddedLoginLocked = false;
  get guest() {
    return isGuestId(this.credentials.getPersonId() ?? 0);
  }
  account?: OnlineAccount;
  nickname = guestName;
  profile?: GamingProfile;
  profileTab: 'games' | 'achievements' | 'game-history' = 'games';
  private readonly historySummaries = new Map<string, HistorySummary>();
  private historyRequest?: { key: string; controller: AbortController };
  private profileHistoryCache?: {
    profile: GamingProfile;
    locale: string;
    rows: Array<
      GamingProfile['placements'][number] & { date: string; replay: string } & HistorySummary
    >;
  };
  get profileHistory() {
    if (!this.profile) return [];
    if (
      this.profileHistoryCache?.profile !== this.profile ||
      this.profileHistoryCache.locale !== i18n.locale
    ) {
      const dates = new Intl.DateTimeFormat(i18n.locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      this.profileHistoryCache = {
        profile: this.profile,
        locale: i18n.locale,
        rows: [...this.profile.placements]
          .sort(
            (a, b) =>
              b.finishedAt.localeCompare(a.finishedAt) ||
              b.number - a.number ||
              b.matchId.localeCompare(a.matchId)
          )
          .slice(0, 20)
          .map((game) => {
            const date = new Date(game.finishedAt);
            return {
              ...game,
              date: Number.isNaN(date.valueOf()) ? '' : dates.format(date),
              replay: replayIdPattern.test(game.matchId) ? `/replay/${game.matchId}` : '',
              ...(this.historySummaries.get(game.matchId) ?? {
                players: [],
                unavailable: !replayIdPattern.test(game.matchId),
              }),
            };
          }),
      };
    }
    return this.profileHistoryCache.rows;
  }
  selectProfileTab(tab: typeof this.profileTab) {
    this.profileTab = tab;
    if (tab === 'game-history') void this.loadProfileHistory();
    else this.historyRequest?.controller.abort();
  }
  private async loadProfileHistory() {
    if (!this.profile || this.screen !== 'profile') return;
    const rows = this.profileHistory;
    const ids = new Set(rows.map((row) => row.matchId));
    const key = [...ids].join(',');
    if (this.historyRequest?.key === key && !this.historyRequest.controller.signal.aborted) return;
    this.historyRequest?.controller.abort();
    const controller = new AbortController();
    this.historyRequest = { key, controller };
    for (const id of this.historySummaries.keys()) {
      if (!ids.has(id)) this.historySummaries.delete(id);
    }
    const pending = rows.filter(
      (row) => row.replay && (!this.historySummaries.has(row.matchId) || row.unavailable)
    );
    await Promise.all(
      Array.from({ length: Math.min(3, pending.length) }, async () => {
        while (!controller.signal.aborted) {
          const row = pending.shift();
          if (!row) return;
          let summary: HistorySummary = { players: [], unavailable: true };
          try {
            const replay = await this.historyReplay(row.matchId, controller.signal);
            const names = replay.pantheon?.players.map((player) => player.name) ?? replay.name;
            const scores =
              replay.pantheon?.scores ?? replay.sc?.filter((_, index) => index % 2 === 0);
            if (
              names?.length === 4 &&
              scores?.length === 4 &&
              names.every((name) => typeof name === 'string') &&
              scores.every(Number.isFinite)
            ) {
              summary = {
                players: names.map((name, seat) => ({ name, score: scores[seat] })),
                unavailable: false,
              };
            }
          } catch {
            if (controller.signal.aborted) return;
          }
          if (controller.signal.aborted || this.disposed) return;
          this.historySummaries.set(row.matchId, summary);
          const current = this.profileHistoryCache?.rows.find(
            (game) => game.matchId === row.matchId
          );
          if (current) Object.assign(current, summary);
          this.changed();
        }
      })
    );
    if (this.historyRequest?.controller === controller) this.historyRequest = undefined;
  }
  private profileErrorText: string | (() => string) = '';
  get profileError(): string {
    return typeof this.profileErrorText === 'function'
      ? this.profileErrorText()
      : this.profileErrorText;
  }
  set profileError(value: string | (() => string)) {
    this.profileErrorText = value;
    this.popupErrors.set('profileError', value);
  }
  profileLoading = false;
  claimingAchievement = '';
  private profileRevision = 0;
  collection?: OnlineCharacterCollection;
  pendingCharacterId?: string;
  contributionRetry?: ContributeOnlineOutfitPayload;
  events: MyEvent[] = [];
  eventsLoaded = false;
  get hasEventLobbies() {
    return !this.guest && this.eventsLoaded && this.events.length > 0;
  }
  currentLobby = 0;
  viewed = '';
  pending = false;
  retry?: TicketAction;
  private errorText: string | (() => string) = '';
  get error(): string {
    return typeof this.errorText === 'function' ? this.errorText() : this.errorText;
  }
  set error(value: string | (() => string)) {
    this.errorText = value;
    this.popupErrors.set('error', value);
  }
  private accountErrorText: string | (() => string) = '';
  get accountError(): string {
    return typeof this.accountErrorText === 'function'
      ? this.accountErrorText()
      : this.accountErrorText;
  }
  set accountError(value: string | (() => string)) {
    this.accountErrorText = value;
    this.popupErrors.set('accountError', value);
  }
  private collectionErrorText: string | (() => string) = '';
  get collectionError(): string {
    return typeof this.collectionErrorText === 'function'
      ? this.collectionErrorText()
      : this.collectionErrorText;
  }
  set collectionError(value: string | (() => string)) {
    this.collectionErrorText = value;
    this.popupErrors.set('collectionError', value);
  }
  private eventsErrorText: string | (() => string) = '';
  get eventsError(): string {
    return typeof this.eventsErrorText === 'function'
      ? this.eventsErrorText()
      : this.eventsErrorText;
  }
  set eventsError(value: string | (() => string)) {
    this.eventsErrorText = value;
    this.popupErrors.set('eventsError', value);
  }
  private messageText: string | (() => string) = '';
  get message(): string {
    return typeof this.messageText === 'function' ? this.messageText() : this.messageText;
  }
  set message(value: string | (() => string)) {
    this.messageText = value;
  }
  watchGames: SpectatorGame[] = [];
  private watchErrorText: string | (() => string) = '';
  get watchError(): string {
    return typeof this.watchErrorText === 'function' ? this.watchErrorText() : this.watchErrorText;
  }
  set watchError(value: string | (() => string)) {
    this.watchErrorText = value;
    this.popupErrors.set('watchError', value);
  }
  private readonly popupErrors = new PopupErrors(
    () => this.changed(),
    [
      'error',
      'inboxError',
      'watchError',
      'shopError',
      'collectionError',
      'profileError',
      'nicknameError',
      'eventsError',
      'accountError',
      'lobbyChatError',
      'matchmakingError',
      'lobbyEnterError',
      'lobbyExitError',
      'lobbyModerationError',
      'refillNotice',
    ]
  );
  private readonly popupStore = new Map<string, { message?: string; revision: number }>();
  get popupError() {
    return this.popupErrors.current(this.screen === 'lobby' ? 'lobbyEnterError' : undefined);
  }
  popupErrorFor(key: string) {
    return this.popupErrors.message(key);
  }
  playingTables = 0;
  private watchSocket?: ReturnType<typeof spectatorSocket>;
  private watchTimer?: ReturnType<typeof setInterval>;
  openWatch(lobbyId = this.currentLobby) {
    if (this.requestMatchmakingExit(() => this.openWatch(lobbyId))) return;
    this.cancelMatchmaking();
    this.currentLobby = lobbyId;
    this.screen = 'watch';
    this.pollLobbyGames(lobbyId);
    this.changed();
  }
  private pollLobbyGames(lobbyId = this.currentLobby) {
    this.stopWatch();
    this.watchGames = [];
    this.playingTables = 0;
    this.watchError = '';
    const socket = spectatorSocket(
      this.credentials.getPersonId()!,
      this.credentials.getAuthToken()!
    );
    this.watchSocket = socket;
    const load = () => socket.emit('spectatorList', { lobbyId });
    socket.on('clientAuthResult', ({ success }) => {
      if (success) load();
      else {
        this.watchError = () => i18n._t('Please log in again to watch games.');
        this.changed();
      }
    });
    socket.on('spectatorGames', (response) => {
      if (response.lobbyId !== this.currentLobby || this.watchSocket !== socket) return;
      this.watchGames = response.games;
      this.playingTables = response.playingTables;
      this.watchError = '';
      this.changed();
    });
    socket.on('spectatorError', ({ message }) => {
      this.watchError = message;
      this.changed();
    });
    socket.on('connect_error', () => {
      this.watchError = () => i18n._t('Unable to load ongoing games. Retrying…');
      this.changed();
    });
    this.watchTimer = setInterval(load, 5000);
    socket.connect();
    this.changed();
  }
  stopWatch() {
    clearInterval(this.watchTimer);
    this.watchSocket?.disconnect();
    this.watchSocket = undefined;
  }
  acquired?: string;
  drawResult?: {
    characterId?: string;
    gems: number;
    ticketType: OnlineTicketType;
    challenge?: OnlineCharacterChallenge;
    returnScreen?: 'home' | 'lobby';
  };
  readonly drafts = new Map<number, string>();
  private readonly listeners = new Set<() => void>();
  private accountRevision = 0;
  private collectionRevision = 0;
  private eventsRevision = 0;
  private disposed = false;
  private requestedMatch = false;
  private matchmakingExit?: () => void;
  private matchmakingExitApproved = false;
  get matchmakingLeaveConfirmation() {
    return !!this.matchmakingExit;
  }

  private requestMatchmakingExit(action: () => void) {
    if (!this.waitingForMatch || this.matchmakingExitApproved) return false;
    this.matchmakingExit = action;
    this.changed();
    return true;
  }

  resolveMatchmakingExit(leave: boolean) {
    const action = this.matchmakingExit;
    this.matchmakingExit = undefined;
    if (leave && action && !this.store.redux.getState().currentMatchId) {
      this.matchmakingExitApproved = true;
      this.cancelMatchmaking();
      action();
    }
    this.changed();
  }

  canRestoreNavigation(navigation: MenuModel['navigation']) {
    if (
      this.waitingForMatch &&
      !this.matchmakingExitApproved &&
      ['SILVER', 'GOLD'].includes(navigation.screen)
    )
      return false;
    const keepsLobby =
      navigation.lobby === this.currentLobby &&
      ['lobby', 'profile', 'messages', 'shop', 'characters', 'draw-result'].includes(
        navigation.screen
      );
    return keepsLobby || !this.requestMatchmakingExit(() => this.restoreNavigation(navigation));
  }
  private playerConnected = false;
  private wasWaiting = false;
  private readonly unsubscribe: () => void;
  private readonly focus = () => {
    if (this.authenticated && !this.store.redux.getState().currentMatchId) void this.refresh();
  };
  private refillTimer?: ReturnType<typeof setTimeout>;

  constructor(
    readonly store: ClientStore,
    readonly api: MenuApi,
    private readonly credentials: Credentials,
    private readonly historyReplay = async (
      id: string,
      signal: AbortSignal
    ): Promise<Pick<Tenhou6File, 'name' | 'sc' | 'pantheon'>> => {
      const response = await fetch(`/replays/${id}.json`, { signal });
      if (!response.ok) throw new Error('Replay unavailable');
      return response.json();
    }
  ) {
    this.unsubscribe = store.redux.subscribe(() => {
      const state = store.redux.getState();
      for (const key of [
        'lobbyChatError',
        'matchmakingError',
        'lobbyEnterError',
        'lobbyExitError',
        'lobbyModerationError',
      ] as const) {
        const message = state[key];
        const revision = state.popupErrorRevisions?.[key] ?? 0;
        const previous = this.popupStore.get(key);
        if (previous?.message !== message || previous?.revision !== revision) {
          this.popupStore.set(key, { message, revision });
          this.popupErrors.set(key, message);
        }
      }
      if (
        state.matchmakingError ||
        state.currentMatchId ||
        (this.wasWaiting && !state.isWaitingForMatch)
      ) {
        this.requestedMatch = false;
        this.matchmakingExit = undefined;
        this.matchmakingExitApproved = false;
      }
      this.wasWaiting = !!state.isWaitingForMatch;
      if (
        state.currentMatchId &&
        (this.screen === 'friendly' ||
          (this.screen === 'characters' && this.returnScreen === 'friendly'))
      )
        this.friendlyGame = true;
      if (this.friendlyGame && !state.currentMatchId) {
        this.friendlyGame = false;
        this.screen = 'home';
      }
      if (state.friendlyRoom && this.screen === 'friendly')
        this.friendlyTarget = state.friendlyRoom.id;
      this.changed();
    });
    window.addEventListener('focus', this.focus);
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  changed() {
    if (
      this.onlinePlayersOpen &&
      (this.screen !== 'lobby' ||
        !this.canModerateLobby ||
        this.store.redux.getState().currentMatchId)
    ) {
      this.onlinePlayersOpen = false;
      clearTimeout(this.onlinePlayersTimer);
    }
    if (!this.disposed) this.listeners.forEach((listener) => listener());
  }

  async start() {
    const guest = readGuestSession();
    if (guest && guest.autoLogin !== false && (!this.credentials.getPersonId() || this.guest)) {
      this.credentials.setPersonId(guest.personId);
      this.credentials.setAuthToken(guest.authToken);
    }
    const id = this.credentials.getPersonId() ?? 0;
    const token = this.credentials.getAuthToken() ?? '';
    this.api.setCredentials(id, token);
    try {
      if (id && token && (await this.api.quickAuthorize())) this.enter(id, token);
    } catch {
      /* Expired credentials leave the login screen available. */
    }
    this.changed();
  }

  async login() {
    if (this.authenticating) return;
    this.authenticating = true;
    this.error = '';
    this.changed();
    try {
      const result =
        this.loginMode === 'code'
          ? await this.api.authorizeCodePhrase(this.codePhrase.trim())
          : await this.api.authorize(this.email, this.password);
      if (!this.disposed) {
        this.credentials.setPersonId(result.personId);
        this.credentials.setAuthToken(result.authToken);
        this.enter(result.personId, result.authToken);
        this.password = '';
        this.codePhrase = '';
      }
    } catch {
      this.error = () =>
        this.loginMode === 'code'
          ? i18n._t('Unable to log in. Check your code phrase.')
          : i18n._t('Unable to log in. Check your email and password.');
    } finally {
      this.authenticating = false;
      this.changed();
    }
  }

  async loginGuest() {
    if (this.authenticating) return;
    this.authenticating = true;
    this.error = '';
    this.changed();
    try {
      const saved = readGuestSession();
      const session = saved
        ? await this.api
            .authorizeGuest(saved.personId, saved.authToken)
            .catch(() => this.api.authorizeGuest())
        : await this.api.authorizeGuest();
      if (this.disposed) return;
      saveGuestSession({
        ...session,
        ...(saved?.personId === session.personId ? { matchId: saved.matchId } : {}),
      });
      this.credentials.setPersonId(session.personId);
      this.credentials.setAuthToken(session.authToken);
      this.enter(session.personId, session.authToken);
    } catch {
      this.error = () => i18n._t('Unable to enter the game. Please try again.');
    } finally {
      this.authenticating = false;
      this.changed();
    }
  }

  openLogin(screen: 'login' | 'register' = 'login') {
    clearTimeout(this.expirationTimer);
    ++this.inboxRevision;
    ++this.messageRevision;
    this.inbox = [];
    this.inboxScroll = 0;
    this.messageScroll = 0;
    this.selectedMessageId = 0;
    this.selectedMessage = undefined;
    this.inboxLoading = false;
    this.messageLoading = false;
    this.inboxError = '';
    this.cancelMatchmaking();
    this.stopWatch();
    if (this.playerConnected) this.store.dispatch({ type: 'DISCONNECT' });
    this.playerConnected = false;
    this.authenticated = false;
    this.screen = screen;
    this.error = '';
    this.changed();
  }

  get canLogout() {
    return (
      this.authenticated &&
      !this.disposed &&
      !this.pending &&
      !this.authenticating &&
      !this.issuedPhrase &&
      !this.embeddedLoginLocked &&
      !this.store.redux.getState().currentMatchId
    );
  }

  logout(exit: () => void) {
    if (!this.canLogout || this.requestMatchmakingExit(() => this.logout(exit))) return;
    if (this.store.redux.getState().friendlyRoom)
      this.store.dispatch({ type: 'EGRESS_FRIENDLY_LEAVE' });
    this.openLogin();
    exit();
  }

  async register() {
    if (this.authenticating || this.issuedPhrase) return;
    this.authenticating = true;
    this.error = '';
    this.changed();
    try {
      const result = await this.api.registerCodeAccount(this.username.trim());
      if (this.disposed) return;
      this.credentials.setPersonId(result.personId);
      this.credentials.setAuthToken(result.authToken);
      this.codeAccount = true;
      this.issuedPhrase = result.passphrase;
    } catch (error) {
      this.error = () =>
        (error as { code?: string })?.code === 'already_exists'
          ? i18n._t('This username is already taken. Choose another one.')
          : i18n._t('Unable to register. Use a unique username of up to 12 characters.');
    } finally {
      this.authenticating = false;
      this.changed();
    }
  }

  finishRegistration() {
    this.issuedPhrase = '';
    this.enter(this.credentials.getPersonId()!, this.credentials.getAuthToken()!);
    this.changed();
  }

  private enter(personId: number, authToken: string) {
    if (this.disposed || this.authenticated) return;
    if (
      isGuestId(personId) &&
      Number(new URLSearchParams(window.location.search).get('lobby')) > 0
    ) {
      this.error = () => i18n._t('Sign in to enter tournament lobbies.');
      this.changed();
      return;
    }
    resetShopSelection(personId);
    this.api.setCredentials(personId, authToken);
    this.authenticated = true;
    this.welcomeDestination = isGuestId(personId) ? 'lobby' : 'home';
    this.welcomePage = 0;
    this.welcomeNicknamePending = false;
    this.welcomeSaving = false;
    this.welcomeFailed = false;
    this.welcomeChecking = !this.guest;
    this.screen = this.guest ? 'lobby' : 'welcome';
    if (this.guest) this.currentLobby = 0;
    const query = new URLSearchParams(window.location.search);
    const friendly = query.get('friendly');
    const watch = query.get('watch');
    if (watch && spectatorMatchPattern.test(watch)) {
      const destination = Number(query.get('lobby') ?? 0);
      window.location.assign(
        '/watch/' +
          watch +
          '?lobby=' +
          (Number.isSafeInteger(destination) && destination >= 0 ? destination : 0)
      );
      return;
    }
    this.store.dispatch({ type: 'SET_CREDENTIALS', payload: { playerId: personId, authToken } });
    this.store.dispatch({ type: 'SETUP_LISTENERS' });
    const lobby = Number(query.get('lobby') ?? 0);
    if (!this.guest && Number.isSafeInteger(lobby) && lobby > 0) {
      this.currentLobby = lobby;
      this.welcomeDestination = 'lobby';
    }
    const watchList = query.has('watchList') && Number.isSafeInteger(lobby) && lobby >= 0;
    if (!watchList) this.connectPlayer();
    if (friendly) {
      this.friendlyTarget = friendly;
      this.welcomeDestination = 'friendly';
      if (this.guest) this.screen = 'friendly';
      this.store.dispatch({ type: 'EGRESS_FRIENDLY_ROOM', payload: { roomId: friendly } });
    }
    if (!zenMode()) {
      this.restoreTicketRequest(personId);
      this.restoreMagicToolRequest(personId);
      try {
        const request = JSON.parse(
          sessionStorage.getItem('skadi-outfit-request-' + personId) ?? 'null'
        ) as ContributeOnlineOutfitPayload | null;
        if (
          request &&
          typeof request.characterId === 'string' &&
          request.amount === 1 &&
          /^[a-zA-Z0-9_-]{16,80}$/.test(request.requestId)
        )
          this.contributionRetry = request;
      } catch {
        /* Storage is optional; the server receipt remains authoritative. */
      }
    }
    void this.loadInbox();
    void this.refresh();
    if (watchList) {
      this.welcomeDestination = 'watch';
      this.welcomeWatchLobby = lobby;
      if (this.screen !== 'welcome') this.openWatch(lobby);
    } else if (this.guest && this.screen === 'lobby') this.pollLobbyGames();
  }

  private connectPlayer() {
    if (this.playerConnected) return;
    this.playerConnected = true;
    this.store.dispatch({ type: 'CONNECT' });
    this.store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby: this.currentLobby } });
  }

  private get receiptKey() {
    return 'skadi-ticket-request-' + this.credentials.getPersonId();
  }

  private restoreTicketRequest(personId: number) {
    try {
      const stored = sessionStorage.getItem('skadi-ticket-request-' + personId);
      if (!stored) return;
      const action = JSON.parse(stored) as TicketAction;
      if (
        ['buy', 'spend'].includes(action.operation) &&
        ['SILVER', 'GOLD'].includes(action.request.type) &&
        typeof action.request.requestId === 'string'
      ) {
        this.retry = action;
        this.error = () => i18n._t('A ticket request is pending. Retry to recover its result.');
      }
    } catch {
      /* Storage is optional; server receipts still protect retries. */
    }
  }

  private get magicToolReceiptKey() {
    return 'skadi-magic-tool-request-' + this.credentials.getPersonId();
  }

  private restoreMagicToolRequest(personId: number) {
    this.magicToolRetry = undefined;
    try {
      const request = JSON.parse(
        sessionStorage.getItem('skadi-magic-tool-request-' + personId) ?? 'null'
      ) as BuyOnlineMagicToolPayload | null;
      if (
        request &&
        magicToolIds.includes(request.itemId as MagicToolId) &&
        /^[a-zA-Z0-9_-]{16,80}$/.test(request.requestId)
      )
        this.magicToolRetry = request;
    } catch {
      /* Storage is optional; the server receipt remains authoritative. */
    }
  }

  async refresh() {
    if (!this.authenticated || this.disposed) return;
    if (this.guest) {
      this.nickname = guestName;
      this.account = undefined;
      this.collection = OnlineCharacterCollection.initialize({
        characters: [{ id: guestCharacter }],
        selectedCharacterId: guestCharacter,
        ownedCharacterIds: [guestCharacter],
      });
      this.events = [];
      this.eventsLoaded = true;
      this.codeAccount = false;
      this.registeredAccount = false;
      this.changed();
      return;
    }
    await Promise.allSettled([
      this.api.getLoginIdentity().then((identity) => {
        if (!this.disposed) {
          this.codeAccount = identity.codeAccount;
          this.registeredAccount = !identity.codeAccount && !!identity.email;
          this.changed();
        }
      }),
      this.refreshNickname(),
      this.refreshAccount(),
      this.refreshCollection(),
      this.refreshShop(),
      this.refreshEvents(),
      this.refreshProfile(),
    ]);
  }

  async refreshAccount() {
    const revision = ++this.accountRevision;
    if (this.screen === 'welcome' && this.welcomeChecking) {
      this.welcomeFailed = false;
      this.accountError = '';
      this.changed();
    }
    try {
      const result = await this.api.getOnlineAccount();
      if (this.disposed || revision !== this.accountRevision) return;
      this.account = result;
      if (this.screen === 'welcome' && this.welcomeChecking) {
        this.welcomeChecking = false;
        this.welcomeFailed = false;
        if (result.welcomeCompleted) this.finishWelcome();
      }
      this.accountError = '';
      clearTimeout(this.refillTimer);
      if (!zenMode() && result.welcomeCompleted && !result.coins && !result.canRefillCoins) {
        this.refillTimer = setTimeout(
          () => void this.refreshAccount(),
          Math.max(1000, result.nextCoinRefillAt - Date.now())
        );
      }
    } catch {
      if (!this.disposed && revision === this.accountRevision) {
        if (this.screen === 'welcome') {
          this.welcomeFailed = true;
          this.accountError = () => i18n._t('Unable to load your welcome story. Please try again.');
        } else this.accountError = () => i18n._t('Unable to load your balance. Please try again.');
      }
    }
    this.changed();
  }

  async refreshNickname(showError = true) {
    if (this.guest || this.disposed || !this.authenticated) return;
    const revision = ++this.nicknameRevision;
    const personId = this.credentials.getPersonId()!;
    const current = () =>
      !this.disposed &&
      revision === this.nicknameRevision &&
      personId === this.credentials.getPersonId();
    try {
      const person = await this.api.getPersonalInfo(personId);
      if (current()) {
        this.nickname = person?.title ?? guestName;
        this.popupErrors.set('nicknameError', '');
        if (person) this.store.dispatch({ type: 'UPDATE_PLAYER_CACHE', payload: person });
      }
    } catch {
      if (showError && current())
        this.popupErrors.set('nicknameError', () =>
          i18n._t('Unable to load gaming profile. Please try again.')
        );
    }
    if (current()) this.changed();
  }

  async refreshCollection() {
    if (zenMode()) return;
    const revision = ++this.collectionRevision;
    try {
      const result = await this.api.getOnlineCharacters();
      if (this.disposed || revision !== this.collectionRevision) return;
      this.collection = result;
      this.showCharacterChallenge(result.characterChallenge ?? undefined);
      if (!this.viewed) this.viewed = result.selectedCharacterId;
      this.collectionError = '';
      if (this.contributionRetry) await this.contributeOutfit(this.contributionRetry.characterId);
    } catch {
      if (!this.disposed && revision === this.collectionRevision)
        this.collectionError = () => i18n._t('Unable to load your team. Please try again.');
    }
    this.changed();
  }

  async refreshShop() {
    if (this.guest || this.disposed) return;
    const revision = ++this.shopRevision;
    // Collection and shop share the same wallet. A later wallet operation wins.
    const collectionRevision = this.collectionRevision;
    try {
      const result = await this.api.getOnlineShop();
      if (this.disposed || revision !== this.shopRevision) return;
      this.shop = result;
      if (this.collection && collectionRevision === this.collectionRevision)
        this.collection.gems = result.gems;
      applyShopSelection(result.selectedItemIds, this.credentials.getPersonId()!);
      this.shopError = '';
    } catch {
      if (!this.disposed && revision === this.shopRevision)
        this.shopError = () => i18n._t('Unable to load the shop. Please try again.');
    }
    this.changed();
  }

  async shopAction(itemId: string, buy: boolean) {
    if (zenMode() || this.guest || this.pending || this.retry || !this.shop) return;
    const item = this.shop.items.find((candidate) => candidate.id === itemId);
    if (!item) return;
    const owned = this.shop.ownedItemIds.includes(itemId);
    if (buy ? owned || (this.collection?.gems ?? this.shop.gems) < item.price : !owned) return;
    const selected = this.shop.selectedItemIds.includes(itemId);
    if (!buy && selected && item.kind !== 'background') return;
    const ids =
      item.kind === 'background'
        ? this.shop.selectedItemIds.filter((id) => id.startsWith('background:') && id !== itemId)
        : [];
    if (!selected || item.kind !== 'background') ids.push(itemId);
    this.shopViewed = itemId;
    ++this.shopRevision;
    ++this.collectionRevision;
    this.pending = true;
    this.shopError = '';
    this.changed();
    try {
      const result = buy
        ? await this.api.buyOnlineShopItem(itemId)
        : await this.api.selectOnlineShopItems(item.kind, ids);
      if (this.disposed) return;
      ++this.shopRevision;
      ++this.collectionRevision;
      this.shop = result;
      if (this.collection) this.collection.gems = result.gems;
      applyShopSelection(result.selectedItemIds, this.credentials.getPersonId()!);
    } catch {
      if (this.disposed) return;
      this.shopError = () => i18n._t('Unable to update this item. Please try again.');
    } finally {
      this.pending = false;
      this.changed();
    }
  }

  async buyMagicTool(itemId: MagicToolId) {
    if (zenMode() || this.guest || this.pending || this.retry || !this.account) return;
    const offer = this.shop?.magicToolOffers.find((item) => item.id === itemId);
    if (this.magicToolRetry && this.magicToolRetry.itemId !== itemId) return;
    if (!this.magicToolRetry && (!offer || this.account.coins < offer.price)) return;
    const request = this.magicToolRetry ?? {
      itemId,
      requestId: Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
        value.toString(16).padStart(2, '0')
      ).join(''),
    };
    this.magicToolRetry = request;
    ++this.accountRevision;
    ++this.collectionRevision;
    ++this.shopRevision;
    this.pending = true;
    this.shopError = '';
    try {
      sessionStorage.setItem(this.magicToolReceiptKey, JSON.stringify(request));
    } catch {
      /* Optional. The same receipt is retained in memory. */
    }
    this.changed();
    try {
      const result = await this.api.buyOnlineMagicTool(request);
      if (this.disposed) return;
      ++this.accountRevision;
      ++this.collectionRevision;
      ++this.shopRevision;
      this.account = { ...result.account, rating: this.account?.rating ?? result.account.rating };
      this.collection = result.collection;
      if (this.shop) this.shop.gems = result.collection.gems;
      this.magicToolRetry = undefined;
    } catch (reason) {
      if (this.disposed) return;
      const code = (reason as { code?: string }).code;
      if (code === 'permission_denied' || code === 'malformed' || code === 'invalid_argument')
        this.magicToolRetry = undefined;
      this.shopError = () => i18n._t('Unable to complete the purchase. Please try again.');
    } finally {
      if (!this.magicToolRetry)
        try {
          sessionStorage.removeItem(this.magicToolReceiptKey);
        } catch {
          /* Optional. */
        }
      this.pending = false;
      this.changed();
    }
  }

  async refreshEvents() {
    const revision = ++this.eventsRevision;
    try {
      const { events } = await this.api.getMyEvents();
      if (this.disposed || revision !== this.eventsRevision) return;
      this.events = events.filter(
        (event) => event.isOnline && event.platformId === PlatformType.PLATFORM_TYPE_PANTHEON
      );
      this.eventsError = '';
      this.eventsLoaded = true;
      if (
        this.screen !== 'watch' &&
        this.currentLobby &&
        !this.events.some((event) => event.id === this.currentLobby)
      ) {
        this.cancelMatchmaking();
        this.currentLobby = 0;
        this.store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby: 0 } });
        if (this.screen === 'lobby') this.screen = this.hasEventLobbies ? 'events' : 'home';
      }
      if (this.screen === 'events' && !this.hasEventLobbies) this.screen = 'home';
    } catch {
      if (!this.disposed && revision === this.eventsRevision)
        this.eventsError = () => i18n._t('Unable to load event lobbies. Please try again.');
    }
    this.changed();
  }

  canOpen(screen: MenuScreen) {
    return !zenMode() || !['shop', 'characters', 'SILVER', 'GOLD', 'draw-result'].includes(screen);
  }

  open(screen: MenuScreen, shopKind?: ShopTab) {
    if (this.screen === 'welcome' || screen === 'welcome' || this.pending || !this.canOpen(screen))
      return;
    if (screen === 'events' && !this.hasEventLobbies) return;
    if (this.guest && !['home', 'lobby', 'watch'].includes(screen)) return;
    if (!this.canRestoreNavigation({ ...this.navigation, screen })) return;
    if (screen === 'shop' && shopKind !== undefined) {
      this.shopKind = shopKind;
      if (this.screen === 'shop') {
        this.changed();
        return;
      }
    }
    if (screen !== 'watch') this.stopWatch();
    if (screen !== 'profile') this.historyRequest?.controller.abort();
    if (screen === 'profile' && this.screen !== 'profile') {
      this.profileReturnScreen = this.waitingForMatch ? 'lobby' : this.screen;
      this.profileTab = 'games';
    }
    if (
      screen === 'shop' ||
      screen === 'messages' ||
      screen === 'characters' ||
      screen === 'SILVER' ||
      screen === 'GOLD' ||
      screen === 'profile'
    ) {
      this.returnScreen = this.waitingForMatch ? 'lobby' : this.screen;
      this.viewed =
        screen === 'characters' && this.contributionRetry
          ? this.contributionRetry.characterId
          : (this.collection?.selectedCharacterId ?? '');
      this.message = '';
      this.acquired = undefined;
      if (!this.retry) this.error = '';
    }
    this.screen = screen;
    if (screen === 'shop') void this.refreshShop();
    if (screen === 'lobby') this.pollLobbyGames();
    if (screen === 'profile') {
      void this.refreshProfile();
    }
    this.changed();
  }

  get navigation() {
    return {
      screen: (this.screen === 'welcome' ? this.welcomeDestination : this.screen) as MenuScreen,
      lobby: this.currentLobby,
      viewed: this.viewed,
      returnScreen: this.returnScreen,
      profileReturnScreen: this.profileReturnScreen,
      drawResult: this.drawResult,
      acquired: this.acquired,
    };
  }

  restoreNavigation(navigation: MenuModel['navigation']) {
    if (this.screen === 'welcome' || navigation.screen === 'welcome') return;
    if (this.pending || this.store.redux.getState().currentMatchId) return;
    if (!this.canRestoreNavigation(navigation)) return;
    if (this.issuedPhrase || this.embeddedLoginLocked) return;
    if (navigation.screen !== 'profile') this.historyRequest?.controller.abort();
    if (!this.authenticated && !['login', 'register'].includes(navigation.screen)) return;
    if (this.authenticated && ['login', 'register'].includes(navigation.screen)) {
      navigation = { ...navigation, screen: this.guest ? 'lobby' : 'home', lobby: 0 };
    }
    if (!this.canOpen(navigation.screen))
      navigation = { ...navigation, screen: 'home', drawResult: undefined, acquired: undefined };
    navigation = {
      ...navigation,
      returnScreen: this.canOpen(navigation.returnScreen) ? navigation.returnScreen : 'home',
      profileReturnScreen: this.canOpen(navigation.profileReturnScreen)
        ? navigation.profileReturnScreen
        : 'home',
    };
    if (this.guest && !['home', 'lobby', 'watch', 'friendly'].includes(navigation.screen)) return;
    const keepsFriendly =
      navigation.screen === 'friendly' ||
      (navigation.screen === 'characters' && navigation.returnScreen === 'friendly');
    if (this.store.redux.getState().friendlyRoom && !keepsFriendly)
      this.store.dispatch({ type: 'EGRESS_FRIENDLY_LEAVE' });
    if (
      navigation.screen === 'friendly' &&
      this.screen !== 'friendly' &&
      !this.store.redux.getState().friendlyRoom
    ) {
      this.openFriendly(this.friendlyTarget);
      return;
    }
    if (navigation.screen === 'events' && !this.hasEventLobbies)
      navigation = { ...navigation, screen: 'home', lobby: 0 };
    if (
      navigation.drawResult?.challenge &&
      navigation.drawResult.challenge.id !== this.collection?.characterChallenge?.id
    ) {
      const completed = navigation.drawResult.challenge;
      const won = completed.status === 'WON';
      navigation = {
        ...navigation,
        screen: won ? 'characters' : 'home',
        viewed: won ? completed.characterId : (this.collection?.selectedCharacterId ?? ''),
        returnScreen: 'home',
        drawResult: undefined,
      };
    } else if (navigation.drawResult?.challenge && this.collection?.characterChallenge) {
      const challenge = this.collection.characterChallenge;
      navigation = {
        ...navigation,
        drawResult: {
          ...navigation.drawResult,
          challenge,
          characterId: challenge.characterId,
          gems: challenge.awardedGems,
        },
      };
    }
    this.stopWatch();
    const lobbyChanged = this.currentLobby !== navigation.lobby;
    const preserveMatchmaking = this.waitingForMatch && !lobbyChanged;
    this.currentLobby = navigation.lobby;
    this.screen = navigation.screen;
    this.viewed = navigation.viewed;
    this.returnScreen = navigation.returnScreen;
    this.profileReturnScreen = navigation.profileReturnScreen;
    this.drawResult = navigation.drawResult;
    if (navigation.screen === 'draw-result') this.acquired = navigation.acquired;
    if (this.screen !== 'lobby' && lobbyChanged && this.playerConnected)
      this.store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby: this.currentLobby } });
    if (this.screen === 'lobby') {
      const connected = this.playerConnected;
      this.connectPlayer();
      if (connected && !preserveMatchmaking)
        this.store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby: this.currentLobby } });
      this.pollLobbyGames();
    } else if (this.screen === 'watch') this.pollLobbyGames();
    else if (this.screen === 'profile') void this.refreshProfile();
    this.changed();
  }

  openLobby(id: number) {
    this.stopWatch();
    if (id && !this.events.some((event) => event.id === id)) return;
    if (id !== this.currentLobby) {
      if (this.requestMatchmakingExit(() => this.openLobby(id))) return;
      this.cancelMatchmaking();
      this.currentLobby = id;
      if (this.playerConnected)
        this.store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby: id } });
    }
    this.connectPlayer();
    this.screen = 'lobby';
    this.pollLobbyGames();
    this.changed();
  }

  back() {
    if (this.screen === 'friendly') {
      this.store.dispatch({ type: 'EGRESS_FRIENDLY_LEAVE' });
      this.screen = 'home';
      this.changed();
      return;
    }
    if (this.screen === 'welcome') return;
    if (this.matchmakingLeaveConfirmation) {
      this.resolveMatchmakingExit(false);
      return;
    }
    if (this.onlinePlayersOpen) {
      this.closeOnlinePlayers();
      return;
    }
    if (this.drawResult?.challenge) return;
    if (this.pending) return;
    if (this.screen === 'lobby' && this.requestMatchmakingExit(() => this.back())) return;
    const destination =
      this.waitingForMatch && this.screen !== 'lobby'
        ? 'lobby'
        : this.screen === 'draw-result' && this.drawResult?.returnScreen
          ? this.drawResult.returnScreen
          : this.screen === 'lobby' && this.currentLobby
            ? this.hasEventLobbies
              ? 'events'
              : 'home'
            : undefined;
    if (this.navigateBack?.(destination)) return;
    if (this.screen === 'draw-result' && this.drawResult) {
      this.screen = this.drawResult.returnScreen ?? this.drawResult.ticketType;
      this.drawResult = undefined;
      this.changed();
      return;
    }
    if (this.screen === 'watch') {
      this.stopWatch();
      this.screen =
        this.currentLobby && !this.events.some((event) => event.id === this.currentLobby)
          ? this.hasEventLobbies
            ? 'events'
            : 'home'
          : 'lobby';
      if (this.screen === 'home') this.currentLobby = 0;
      if (this.screen === 'lobby') {
        this.connectPlayer();
        this.pollLobbyGames();
      }
      this.changed();
      return;
    }
    if (this.screen === 'profile') this.screen = this.profileReturnScreen;
    else if (
      this.screen === 'shop' ||
      this.screen === 'messages' ||
      this.screen === 'characters' ||
      this.screen === 'SILVER' ||
      this.screen === 'GOLD'
    )
      this.screen = this.returnScreen;
    else if (this.screen === 'lobby') {
      this.stopWatch();
      this.cancelMatchmaking();
      this.screen = this.currentLobby && this.hasEventLobbies ? 'events' : 'home';
    } else this.screen = 'home';
    if (this.screen === 'events' && !this.hasEventLobbies) this.screen = 'home';
    if (!this.canOpen(this.screen)) this.screen = 'home';
    if (this.screen === 'lobby') this.pollLobbyGames();
    this.changed();
  }

  readyTournament() {
    const state = this.store.redux.getState();
    const tournament = state.tournamentLobby;
    if (
      !tournament?.isTournament ||
      tournament.lobby !== this.currentLobby ||
      state.tournamentReadyPending ||
      !['seated', 'waiting'].includes(tournament.phase) ||
      !tournament.players.some((p) => p.id === state.auth?.playerId && !p.bot)
    )
      return;
    this.store.dispatch({
      type: tournament.ready ? 'EGRESS_TOURNAMENT_UNREADY' : 'EGRESS_TOURNAMENT_READY',
      payload: { lobby: this.currentLobby, seatingId: tournament.seatingId },
    });
  }

  matchmaking(withAi = false) {
    if (this.waitingForMatch || (withAi && this.currentLobby)) return;
    this.matchmakingExitApproved = false;
    this.requestedMatch = true;
    this.store.dispatch({
      type: 'EGRESS_REQUEST_MATCHMAKING',
      payload: { lobby: this.currentLobby, ...(withAi ? { withAi: true } : {}) },
    });
  }

  cancelMatchmaking() {
    if (this.waitingForMatch) {
      this.requestedMatch = false;
      this.store.dispatch({
        type: 'EGRESS_CANCEL_MATCHMAKING',
        payload: { lobby: this.currentLobby },
      });
    }
  }

  get waitingForMatch() {
    return this.requestedMatch || !!this.store.redux.getState().isWaitingForMatch;
  }

  async refreshProfile() {
    const revision = ++this.profileRevision;
    this.profileLoading = true;
    this.profileError = '';
    this.changed();
    try {
      const profile = await this.api.getGamingProfile();
      if (!this.disposed && revision === this.profileRevision) {
        this.profile = profile;
        if (this.profileTab === 'game-history') void this.loadProfileHistory();
      }
    } catch {
      if (!this.disposed && revision === this.profileRevision)
        this.profileError = () => i18n._t('Unable to load gaming profile. Please try again.');
    } finally {
      if (!this.disposed && revision === this.profileRevision) {
        this.profileLoading = false;
        this.changed();
      }
    }
  }

  async claimAchievement(achievementId: string) {
    const achievement = this.profile?.achievements.find((item) => item.id === achievementId);
    if (
      zenMode() ||
      this.guest ||
      this.pending ||
      this.disposed ||
      !this.authenticated ||
      !achievement?.unlockedAt ||
      achievement.claimedAt
    )
      return;
    const personId = this.credentials.getPersonId();
    const token = this.credentials.getAuthToken();
    const current = () =>
      !this.disposed &&
      personId === this.credentials.getPersonId() &&
      token === this.credentials.getAuthToken();
    this.pending = true;
    this.claimingAchievement = achievementId;
    ++this.profileRevision;
    ++this.accountRevision;
    this.profileLoading = false;
    this.profileError = '';
    this.changed();
    try {
      const result = await this.api.claimGamingAchievement(achievementId);
      if (!current()) return;
      ++this.profileRevision;
      ++this.accountRevision;
      this.profile = result.profile;
      this.profileLoading = false;
      this.account = result.account;
      this.accountError = '';
    } catch {
      if (current())
        this.profileError = () =>
          i18n._t('Unable to claim the achievement reward. Please try again.');
    } finally {
      if (current()) {
        this.pending = false;
        this.claimingAchievement = '';
        this.changed();
      }
    }
  }

  sendChat() {
    if (
      this.currentLobby === 0 ||
      isMobileDevice() ||
      this.store.redux.getState().lobbyChatModeration?.muted
    )
      return;
    const message = this.drafts.get(this.currentLobby)?.trim();
    if (!message) return;
    this.store.dispatch({
      type: 'EGRESS_LOBBY_CHAT',
      payload: { lobbyId: this.currentLobby, message },
    });
    this.drafts.set(this.currentLobby, '');
    this.changed();
  }

  async pasteCodePhrase() {
    if (this.pastingPhrase || this.authenticating) return;
    this.pastingPhrase = true;
    this.error = '';
    this.changed();
    try {
      if (!navigator.clipboard?.readText) throw new Error('Clipboard unavailable');
      const phrase = (await navigator.clipboard.readText()).trim();
      if (!this.disposed) this.codePhrase = phrase;
    } catch {
      if (!this.disposed)
        this.error = () =>
          i18n._t('Unable to paste the passphrase. Check clipboard access and try again.');
    } finally {
      this.pastingPhrase = false;
      this.changed();
    }
  }

  openForsetiLogin() {
    if (this.authenticating || this.screen !== 'login') return;
    this.forsetiLoginOpen = true;
    this.changed();
  }

  closeForsetiLogin() {
    this.forsetiLoginOpen = false;
    this.changed();
  }

  async completeForsetiLogin() {
    if (this.authenticated || !['login', 'register'].includes(this.screen) || this.authenticating)
      return;
    this.embeddedLoginLocked = false;
    this.forsetiLoginOpen = false;
    this.authenticating = true;
    this.error = '';
    this.changed();
    try {
      await this.start();
      if (!this.authenticated && !this.disposed)
        this.error = () => i18n._t('Unable to log in. Please try again.');
    } finally {
      this.authenticating = false;
      this.changed();
    }
  }

  async refill() {
    if (zenMode() || this.pending || !this.account || this.account.coins !== 0) return;
    this.accountError = '';
    if (!this.account.canRefillCoins) {
      this.popupErrors.set('refillNotice', () =>
        i18n._t(
          'You have already used your free refill today. Come back tomorrow or try getting coins by playing!'
        )
      );
      this.changed();
      return;
    }
    ++this.accountRevision;
    this.pending = true;
    this.popupErrors.set('refillNotice', '');
    this.changed();
    try {
      const result = await this.api.refillOnlineCoins();
      ++this.accountRevision;
      this.account = { ...result, rating: this.account?.rating ?? result.rating };
      this.popupErrors.set('refillNotice', () =>
        i18n._t(
          'Your balance was refilled. You can refill your coins only once a day and only if your balance reaches zero'
        )
      );
    } catch {
      this.accountError = () => i18n._t('Unable to refill coins. Please try again.');
    } finally {
      this.pending = false;
      this.changed();
    }
  }

  private refreshFriendlyProfile() {
    const room = this.store.redux.getState().friendlyRoom;
    if (room?.status === 'waiting')
      this.store.dispatch({ type: 'EGRESS_FRIENDLY_ROOM', payload: { roomId: room.id } });
  }

  async select(characterId: string) {
    if (
      zenMode() ||
      this.pending ||
      this.retry ||
      !this.collection?.ownedCharacterIds.includes(characterId)
    )
      return;
    ++this.collectionRevision;
    this.pendingCharacterId = characterId;
    this.pending = true;
    this.error = '';
    this.changed();
    try {
      const result = await this.api.selectOnlineCharacter(characterId);
      ++this.collectionRevision;
      this.collection = result;
      this.refreshFriendlyProfile();
    } catch {
      this.error = () => i18n._t('Unable to select this teammate. Please try again.');
    } finally {
      this.pendingCharacterId = undefined;
      this.pending = false;
      this.changed();
    }
  }

  characterArtwork(characterId: string) {
    return outfitCharacter(
      characterId,
      this.collection?.activeBondCharacterIds.includes(characterId) ?? false
    );
  }

  async outfit(characterId: string, unlock: boolean) {
    const collection = this.collection;
    if (
      zenMode() ||
      this.pending ||
      this.retry ||
      !collection?.ownedCharacterIds.includes(characterId)
    )
      return;
    const unlocked = collection.unlockedBondCharacterIds.includes(characterId);
    if (unlock ? unlocked || collection.gems < collection.outfitPrice : !unlocked) return;
    ++this.collectionRevision;
    this.pending = true;
    this.error = '';
    this.changed();
    try {
      const result = unlock
        ? await this.api.unlockOnlineOutfit(characterId)
        : await this.api.selectOnlineOutfit(
            characterId,
            !collection.activeBondCharacterIds.includes(characterId)
          );
      ++this.collectionRevision;
      this.collection = result;
      this.refreshFriendlyProfile();
    } catch {
      this.error = () => i18n._t('Unable to update this outfit. Please try again.');
    } finally {
      this.pending = false;
      this.changed();
    }
  }

  outfitSpent(characterId: string) {
    return this.collection?.unlockedBondCharacterIds.includes(characterId)
      ? this.collection.outfitPrice
      : (this.collection?.outfitProgress.find((item) => item.characterId === characterId)
          ?.spentGems ?? 0);
  }

  async contributeOutfit(characterId: string) {
    const collection = this.collection;
    if (zenMode() || this.pending || this.retry || !collection) return;
    const retry = this.contributionRetry;
    if (retry && (retry.characterId !== characterId || retry.amount !== 1)) return;
    if (
      !retry &&
      (collection.gems < 1 ||
        collection.outfitPrice - this.outfitSpent(characterId) < 1 ||
        collection.unlockedBondCharacterIds.includes(characterId) ||
        !collection.ownedCharacterIds.includes(characterId))
    )
      return;
    const request = retry ?? {
      characterId,
      amount: 1,
      requestId: Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
        value.toString(16).padStart(2, '0')
      ).join(''),
    };
    this.contributionRetry = request;
    try {
      sessionStorage.setItem(
        'skadi-outfit-request-' + this.credentials.getPersonId(),
        JSON.stringify(request)
      );
    } catch {
      /* Optional local persistence; retries retain the request in memory. */
    }
    ++this.collectionRevision;
    this.pending = true;
    this.error = '';
    this.changed();
    try {
      this.collection = await this.api.contributeOnlineOutfit(request);
      ++this.collectionRevision;
      this.contributionRetry = undefined;
      try {
        sessionStorage.removeItem('skadi-outfit-request-' + this.credentials.getPersonId());
      } catch {
        /* The same receipt is safe to recover again after reloading. */
      }
    } catch {
      this.error = () =>
        i18n._t('Unable to confirm your wishing crystal. Retry to recover its result.');
    } finally {
      this.pending = false;
      this.changed();
    }
  }

  draw(operation: TicketAction['operation'], type: OnlineTicketType) {
    if (zenMode() || this.pending || this.retry) return;
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
      value.toString(16).padStart(2, '0')
    ).join('');
    return this.ticketAction({ operation, request: { type, requestId } });
  }

  private showCharacterChallenge(challenge?: OnlineCharacterChallenge) {
    if (zenMode() || !challenge || this.store.redux.getState().currentMatchId) return;
    if (
      this.drawResult?.challenge?.id !== challenge.id ||
      this.drawResult.challenge.status !== challenge.status
    ) {
      this.drawResult = {
        characterId: challenge.characterId,
        gems: challenge.awardedGems,
        ticketType: this.drawResult?.ticketType ?? 'SILVER',
        challenge,
      };
    }
    this.viewed = challenge.characterId;
    this.screen = 'draw-result';
  }

  async startCharacterChallenge() {
    const challenge = this.collection?.characterChallenge;
    if (
      zenMode() ||
      !challenge ||
      this.pending ||
      this.waitingForMatch ||
      !['OFFERED', 'PLAYING'].includes(challenge.status)
    )
      return;
    this.cancelMatchmaking();
    this.stopWatch();
    this.currentLobby = 0;
    this.connectPlayer();
    this.requestedMatch = true;
    this.changed();
    try {
      if (this.store.redux.getState().lobby?.current !== 0) {
        const ready = Promise.withResolvers<undefined>();
        const unsubscribe = this.store.redux.subscribe(() => {
          const state = this.store.redux.getState();
          if (state.lobbyEnterError) ready.reject(new Error('Lobby entry failed'));
          else if (state.lobby?.current === 0) ready.resolve(undefined);
        });
        const timer = setTimeout(() => ready.reject(new Error('Lobby entry timed out')), 15000);
        this.store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby: 0 } });
        try {
          await ready.promise;
        } finally {
          clearTimeout(timer);
          unsubscribe();
        }
      }
      if (this.disposed) return;
      this.store.dispatch({
        type: 'EGRESS_REQUEST_MATCHMAKING',
        payload: { lobby: 0, withAi: true, challengeId: challenge.id },
      });
    } catch {
      this.requestedMatch = false;
      this.error = () => i18n._t('Unable to start the challenge. Please try again.');
      this.changed();
    }
  }

  async resolveCharacterChallenge(decline = false) {
    const challenge = this.collection?.characterChallenge;
    if (zenMode() || !challenge || this.pending) return;
    this.pending = true;
    ++this.collectionRevision;
    this.error = '';
    this.changed();
    try {
      const resolved = decline ? await this.api.declineCharacterChallenge(challenge.id) : challenge;
      // Keep the declined response until the player continues to its reward reveal.
      if (!decline) await this.api.acknowledgeCharacterChallenge(resolved.id);
      const collection = await this.api.getOnlineCharacters();
      if (this.disposed) return;
      ++this.collectionRevision;
      this.collection = collection;
      if (collection.characterChallenge) this.showCharacterChallenge(collection.characterChallenge);
      else {
        const won = resolved.status === 'WON';
        const returnScreen = this.waitingForMatch ? 'lobby' : 'home';
        this.drawResult =
          !won && resolved.awardedGems > 0
            ? {
                gems: resolved.awardedGems,
                ticketType: this.drawResult?.ticketType ?? 'SILVER',
                returnScreen,
              }
            : undefined;
        this.message = '';
        this.acquired = won ? resolved.characterId : undefined;
        this.viewed = won ? resolved.characterId : collection.selectedCharacterId;
        this.returnScreen = returnScreen;
        this.screen = won ? 'characters' : this.drawResult ? 'draw-result' : returnScreen;
      }
    } catch {
      this.error = () => i18n._t('Unable to update the challenge. Please try again.');
      await this.refreshCollection();
    } finally {
      this.pending = false;
      this.changed();
    }
  }

  async ticketAction(action: TicketAction) {
    if (zenMode() || this.pending) return;
    ++this.accountRevision;
    ++this.collectionRevision;
    this.pending = true;
    this.error = '';
    this.message = '';
    this.acquired = undefined;
    this.retry = action;
    try {
      sessionStorage.setItem(this.receiptKey, JSON.stringify(action));
    } catch {
      /* Optional. */
    }
    this.changed();
    try {
      const result =
        action.operation === 'buy'
          ? await this.api.buyOnlineTicket(action.request)
          : await this.api.spendOnlineTicket(action.request);
      ++this.accountRevision;
      ++this.collectionRevision;
      this.account = { ...result.account, rating: this.account?.rating ?? result.account.rating };
      this.collection = result.collection;
      this.retry = undefined;
      try {
        sessionStorage.removeItem(this.receiptKey);
      } catch {
        /* Optional. */
      }
      if (action.operation === 'buy') this.message = '';
      else if (result.acquiredCharacterId) {
        this.acquired = result.acquiredCharacterId;
        this.viewed = result.acquiredCharacterId;
        const teammate = result.acquiredCharacterId;
        this.message = () => i18n._t('%1 joined your team!', [characterName(teammate)]);
      } else if (result.awardedGems === 0)
        this.message = () => i18n._t('No one answered that earlier invitation.');
      if (action.operation === 'spend') {
        const challenge =
          result.collection.characterChallenge ?? result.characterChallenge ?? undefined;
        this.drawResult = {
          characterId: challenge?.characterId ?? result.acquiredCharacterId ?? undefined,
          gems: result.awardedGems,
          ticketType: action.request.type,
          challenge,
        };
        this.screen = 'draw-result';
        if (challenge) this.showCharacterChallenge(challenge);
      }
    } catch (reason) {
      const code = (reason as { code?: string }).code;
      if (code === 'permission_denied' || code === 'malformed' || code === 'invalid_argument') {
        this.retry = undefined;
        try {
          sessionStorage.removeItem(this.receiptKey);
        } catch {
          /* Optional. */
        }
      }
      this.error = () =>
        i18n._t('Unable to confirm the ticket request. Retry to recover its result.');
    } finally {
      this.pending = false;
      this.changed();
    }
  }

  dispose() {
    clearTimeout(this.onlinePlayersTimer);
    ++this.nicknameRevision;
    this.historyRequest?.controller.abort();
    clearTimeout(this.expirationTimer);
    this.popupErrors.dispose();
    ++this.inboxRevision;
    ++this.messageRevision;
    ++this.profileRevision;
    ++this.shopRevision;
    this.stopWatch();
    this.disposed = true;
    ++this.accountRevision;
    ++this.collectionRevision;
    ++this.eventsRevision;
    this.unsubscribe();
    clearTimeout(this.refillTimer);
    window.removeEventListener('focus', this.focus);
    this.listeners.clear();
  }
}
