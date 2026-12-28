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

import { messageContent } from '../../Common/messageContent';
import { practiceBotName } from '../../Common/botPool';
import { isGuestId, guestName } from '../../Common/guests';
import { MenuModel, type MenuScreen } from '../app/gui/application/MenuModel';
import { welcomeGift, welcomeLabels } from '../app/gui/application/welcome';
import { BrowserHistory } from '../app/gui/application/BrowserHistory';
import { LoginFrame } from '../app/gui/application/LoginFrame';
import { NicknameFrame } from '../app/gui/application/NicknameFrame';
import { api, storage, store } from '../app/gui/services';
import { zenMode, setZenMode } from '../app/gui/settings/zenMode';
import { gameInputSettings, setGameInputSetting } from '../app/gui/settings/gameInput';
import { cosmetics, onCosmetics } from '../app/gui/settings/cosmetics';
import { tableSurface, onTableSurface } from '../app/gui/settings/tableSurface';
import {
  tileArtwork,
  setTileArtwork,
  isTileArtwork,
  onTileArtwork,
} from '../app/gui/settings/tileArtwork';
import {
  tileModel,
  isTileModel,
  setTileModel,
  sloppyDiscard,
  setSloppyDiscard,
  tileLabels,
  setTileLabels,
  fullDoraHighlight,
  setFullDoraHighlight,
  onTileAppearance,
} from '../app/gui/settings/tileAppearance';
import { selectedBackgrounds, onShopSelection } from '../app/gui/settings/shopSelection';
import { activeClock, clockOffset } from '../app/gui/overlay/components/presentationTimer';
import { playerCharacter } from '../app/gui/overlay/characters/playerCharacter';
import { challengeSpeech, characterName, characterText } from '../app/i18n/characters';
import { matchmakingLabels } from '../app/i18n/matchmaking';
import { achievementTitle } from '../app/i18n/achievements';
import { isMobileDevice } from '../app/platform';
import { i18n, isLanguage } from '../app/i18n';
import { watchReplayAvailability } from '../app/replay/availability';
import { copyText } from '../app/gui/helpers/clipboard';
import { ScreenAwake } from '../app/gui/helpers/screenAwake';
import {
  applicationInstallation,
  installApplication,
  onApplicationInstallationChange,
} from '../app/pwaInstall';

import type { AppActionTypes } from '../app/backend/store/actions';
import type { IClientState } from '../app/types';
import type { MagicToolId } from '../../Common/shop';
import { lobbyRuleRows } from '../app/i18n/lobbyRules';
import { findSticker } from '../../Common/stickers';
import { env } from '../app/env';
import { replay, watch } from './routes';
import { replayIdPattern, type ReplayGame } from '../../Common/replay/model';
import { encodeTenhou6, tenhou6Only } from '../../Common/replay/encode';
import { spectatorMatchPattern } from '../../Common/spectator';
import { readGuestSession, saveGuestSession } from '../app/backend/util/guest';

const inputSettings = () => ({
  ...gameInputSettings(),
  mouseMode: !matchMedia('(pointer: coarse)').matches,
});
const params = new URLSearchParams(location.search);
const preview =
  import.meta.env.MODE === 'development'
    ? (params.get('preview') ??
      (location.pathname === '/screen-preview'
        ? (params.get('screen') ?? 'home')
        : location.pathname === '/__scene-tests__'
          ? 'initial-deal'
          : undefined))
    : undefined;

export function tableData(s: IClientState) {
  const { currentRound, currentGame, currentMatchId } = s;
  const ids = currentRound.tableState.players;
  const clock = activeClock(s);
  const describePlayer = (id: number) => {
    const p = s.playersDataCache[id];
    return {
      id,
      title: isGuestId(id)
        ? guestName
        : p?.title ||
          currentGame.playersData[id]?.title ||
          (id < 0 ? (practiceBotName(id) ?? i18n._t('Bot')) : i18n._t('You')),
      character: playerCharacter(id, p?.characterId ?? currentGame.playersData[id]?.character),
      bot: s.currentBotPlayers?.includes(id) === true || (id < 0 && !isGuestId(id)),
      rating: p?.onlineRating,
    };
  };
  const players = ids.map(describePlayer);
  // Exclude credentials, profile caches and the entire replay log from updates.
  return {
    currentRound,
    currentGame,
    currentMatchId,
    lobby: s.lobby?.current ?? 0,
    isAiMatch: s.isAiMatch,
    players,
    sessionPlayers: currentGame.sessionResult?.players.map(describePlayer),
    playerId: s.auth?.playerId,
    clock,
    offset: clockOffset(s, Date.now()),
    ownClock: !!clock && s.timing?.clocks[s.auth?.playerId ?? 0]?.requestId === clock.requestId,
    connection: s.connection,
    automation: s.automation,
    canCancelMatch: s.canCancelMatch,
    forced: s.forcedAutomaticPlay,
    challenge: s.characterChallenge,
    cosmetics: s.cosmetics,
    profilesLoading: !!s.playerProfilesLoading,
    stickers: s.stickers?.map((x) => ({ ...x, image: findSticker(x.stickerId) })),
    stickerAccess: s.stickerAccess,
  };
}

function menuData(m: MenuModel, pendingAction: string) {
  const s = m.store.redux.getState(),
    c = m.collection,
    popup = m.popupError;
  const matchmaking = matchmakingLabels();
  return {
    screen: m.screen,
    automation: s.automation,
    friendlyRoom:
      m.screen === 'friendly' && s.friendlyRoom
        ? {
            id: s.friendlyRoom.id,
            ownerId: s.friendlyRoom.ownerId,
            status: s.friendlyRoom.status,
            players: s.friendlyRoom.players,
            matchId: s.friendlyRoom.matchId,
          }
        : undefined,
    friendlyPending: s.friendlyPending,
    friendlyFailure: s.friendlyFailure,
    friendlyConnected: s.connection?.connected,
    friendlyError: m.friendlyError,
    friendlyLinkCopied: m.friendlyLinkCopied,
    welcome:
      m.screen === 'welcome'
        ? {
            page: m.welcomePage,
            text: m.welcomeText,
            checking: m.welcomeChecking,
            saving: m.welcomeSaving,
            failed: m.welcomeFailed,
            speaker: characterName('female1'),
            labels: welcomeLabels(),
            resources: welcomeGift,
          }
        : undefined,
    account: m.account,
    title: m.nickname,
    guest: m.guest,
    codeAccount: m.codeAccount,
    canChangeNickname: m.canChangeNickname,
    events: m.events,
    eventsError: m.eventsError,
    lobby: m.currentLobby,
    stats: s.lobby,
    lobbyRules:
      s.lobby?.current === m.currentLobby && s.lobby.rules
        ? lobbyRuleRows(s.lobby.rules)
        : undefined,
    lobbyBlocked: Boolean(s.lobbyEnterError),
    canModerateLobby: m.canModerateLobby,
    chatMuted: s.lobbyChatModeration?.lobby === m.currentLobby && s.lobbyChatModeration.muted,
    onlinePlayersOpen: m.onlinePlayersOpen,
    onlinePlayers: m.onlinePlayersOpen ? m.onlinePlayers : undefined,
    onlinePlayersLoading: s.lobbyPlayersLoading,
    lobbyMutePending: s.lobbyMutePending,
    lobbyError: m.popupErrorFor('lobbyEnterError')
      ? i18n._t('Unable to enter this lobby. Event access requires an active registration.')
      : undefined,
    waiting: m.waitingForMatch,
    matchmakingStatus: m.waitingForMatch ? matchmaking.status : undefined,
    matchmakingLeave: m.matchmakingLeaveConfirmation ? matchmaking : undefined,
    playerId: s.auth?.playerId,
    tournament:
      s.tournamentLobby?.lobby === m.currentLobby && s.tournamentLobby.isTournament
        ? s.tournamentLobby
        : undefined,
    readyPending: s.tournamentReadyPending,
    canJoin: !m.currentLobby || s.tournamentLobby?.isTournament === false,
    games: m.watchGames,
    count: m.playingTables,
    chat:
      m.currentLobby === 0
        ? []
        : s.lobbyChatMessages?.slice(-100).map((line) => ({
            ...line,
            // Empty server names use the cached player name.
            // oxlint-disable-next-line typescript/prefer-nullish-coalescing
            title: line.title || s.playersDataCache[line.from]?.title,
          })),
    draft: m.drafts.get(m.currentLobby),
    pending: m.pending,
    pendingAction: m.pending ? pendingAction : '',
    claimingAchievement: m.claimingAchievement,
    achievementRewards:
      m.profile?.achievements.filter((item) => item.unlockedAt && !item.claimedAt).length ?? 0,
    retry: !!m.retry,
    magicRetry: m.magicToolRetry?.itemId,
    error: popup?.key === 'refillNotice' ? m.message : (popup?.message ?? m.message),
    information: popup?.key === 'refillNotice' ? popup.message : undefined,
    accountError: popup?.key === 'accountError',
    inbox:
      m.screen === 'messages'
        ? m.inbox.map((item) => ({
            ...item,
            date: new Date(item.sentAt).toLocaleDateString(i18n.locale),
          }))
        : undefined,
    unread: m.unreadMessages,
    message: m.selectedMessage && {
      ...m.selectedMessage,
      blocks: messageContent(m.selectedMessage.body),
      date:
        new Date(m.selectedMessage.sentAt).toLocaleString(i18n.locale) +
        (m.selectedMessage.expiresAt
          ? '   ·   ' +
            i18n._t('Expires %1', [
              new Date(m.selectedMessage.expiresAt).toLocaleString(i18n.locale),
            ])
          : ''),
    },
    profile:
      m.screen === 'profile' && m.profile
        ? {
            ...m.profile,
            achievements: m.profile.achievements.map((item) => ({
              ...item,
              title: achievementTitle(item),
            })),
          }
        : undefined,
    profileLoading: m.profileLoading,
    profileTab: m.profileTab,
    profileHistory:
      m.screen === 'profile' ? m.profileHistory.filter((game) => !game.unavailable) : undefined,
    gems: c?.gems,
    collection:
      c && ['characters', 'draw-result', 'SILVER', 'GOLD'].includes(m.screen)
        ? {
            ...c,
            characters: c.characters.map(({ id }) => ({
              ...characterText(id),
              artwork: m.characterArtwork(id),
              spent: m.outfitSpent(id),
            })),
          }
        : undefined,
    viewed: m.viewed,
    pendingCharacterId: m.pendingCharacterId,
    collectionReady: !!c,
    shop: m.screen === 'shop' ? m.shop : undefined,
    shopKind: m.shopKind,
    draw: m.drawResult && {
      ...m.drawResult,
      characterName: m.drawResult.characterId ? characterName(m.drawResult.characterId) : '',
      speech: m.drawResult.challenge && challengeSpeech(m.drawResult.challenge),
    },
    acquired: m.acquired,
    // Empty saved character IDs use the default artwork.
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing
    character: m.characterArtwork(c?.selectedCharacterId || 'female1'),
  };
}

export class Bridge {
  prepared = true;
  private readonly screenAwake = new ScreenAwake();
  inspectMenu() {
    const m = this.menu;
    return {
      screen: m?.screen,
      currentLobby: m?.currentLobby,
      viewed: m?.viewed,
      selected: m?.collection?.selectedCharacterId,
      pending: m?.pending,
    };
  }
  private menu?: MenuModel;
  private menuAction = '';
  private login?: LoginFrame;
  private nickname?: NicknameFrame;
  get nativeModalOpen() {
    return this.nickname?.visible === true;
  }
  private history?: BrowserHistory<
    MenuModel['navigation'] & {
      modal: string;
      watch?: { matchId: string; lobby: number };
      replay?: string;
    }
  >;
  private watchRoute?: { matchId: string; lobby: number };
  private replayRoute?: string;
  private replayRequest?: AbortController;
  private readonly feedback: Record<string, unknown> = {};
  private sessionLink = '';
  private stopReplayCheck?: () => void;
  private resetCopy?: ReturnType<typeof setTimeout>;
  private resetFriendlyCopy?: ReturnType<typeof setTimeout>;
  private showFeedback(value: Record<string, unknown>) {
    if (this.disposed) return;
    Object.assign(this.feedback, value);
    this.deliver(JSON.stringify({ preferences: value }));
  }
  private nativeNavigation?: { read(): string; apply(modal: string): void };
  attachNativeNavigation(navigation: { read(): string; apply(modal: string): void }) {
    this.nativeNavigation = navigation;
  }
  syncNavigation() {
    if (!this.disposed) this.history?.sync();
  }
  private spectator?: Exclude<ReturnType<typeof watch>, void>;
  private playback = false;
  private loadingReplay = false;
  private replayExport?: ReplayGame;
  private status = '';
  private previewWatching = false;
  private stop = () => {};
  private unsubscribe = () => {};
  private lastMatch = '';
  private lastPacket = '';
  private queued = false;
  private disposed = false;
  private obscured = false;
  private get ownLiveMatch() {
    const state = this.menu?.store.redux.getState();
    return !!state?.currentMatchId && !state.currentGame.sessionResult;
  }
  private preferenceKey = '';
  private readonly preferenceSubscriptions: (() => void)[];
  constructor(private readonly deliver: (state: string) => void) {
    this.preferenceSubscriptions = [
      onCosmetics(this.refresh),
      onTableSurface(this.refresh),
      onTileArtwork(this.refresh),
      onTileAppearance(this.refresh),
      onShopSelection(this.refresh),
      onApplicationInstallationChange(() =>
        this.showFeedback({ installation: applicationInstallation() })
      ),
    ];
  }

  private readonly schedule = () => {
    if (this.disposed) return;
    if ((this.watchRoute || this.replayRoute) && this.ownLiveMatch) {
      this.stopViewing();
      this.history?.sync();
    }
    if (this.playback) {
      const preferences = JSON.stringify({
        surface: tableSurface(),
        tileArtwork: tileArtwork(),
        tileModel: tileModel(),
        sloppyDiscard: sloppyDiscard(),
        tileLabels: tileLabels(),
        fullDoraHighlight: fullDoraHighlight(),
        back: cosmetics().tileBack,
        backgrounds: selectedBackgrounds(),
        input: inputSettings(),
        language: i18n.language,
        installation: applicationInstallation(),
      });
      if (preferences !== this.preferenceKey) {
        this.preferenceKey = preferences;
        this.deliver('{"preferences":' + preferences + '}');
      }
      return;
    }
    // Every game packet is a presentation step. Preserve rapid ingress events;
    // only menus may combine notifications into one microtask.
    if (this.menu?.store.redux.getState().currentMatchId) {
      this.flush();
      return;
    }
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      this.flush();
    });
  };
  private readonly flush = () => {
    if (this.disposed || this.playback) return;
    const m = this.menu;
    const state = m?.store.redux.getState();
    this.screenAwake.setActive(!!state?.currentMatchId || this.feedback.watchWaiting === true);
    if (import.meta.env.MODE === 'development' && location.pathname === '/__scene-tests__') {
      const practice = document.getElementById('scene-practice');
      if (practice) {
        practice.hidden = !!state?.currentMatchId;
        const canvas = document.querySelector<HTMLCanvasElement>('.gameTable canvas');
        if (canvas) canvas.hidden = !state?.currentMatchId;
      }
    }
    if (m && this.lastMatch && !state?.currentMatchId && !preview) {
      if (m.screen !== 'draw-result' || !m.drawResult) m.open('home');
      void m.refresh();
    }
    this.lastMatch = state?.currentMatchId ?? '';
    if (!state?.currentMatchId) this.history?.sync();
    this.login?.refresh(!!m && !m.authenticated && ['login', 'register'].includes(m.screen));
    this.nickname?.refresh();
    const replayLink = state?.currentGame.sessionResult?.replayLink ?? '';
    if (replayLink !== this.sessionLink) {
      this.stopReplayCheck?.();
      this.sessionLink = replayLink;
      this.feedback.sessionReplayAvailable = false;
      this.stopReplayCheck = watchReplayAvailability(replayLink, () =>
        this.showFeedback({ sessionReplayAvailable: true })
      );
    }
    const packet = JSON.stringify({
      ...this.feedback,
      deterministicBacks: !!preview && !params.has('randomBacks'),
      zen: zenMode(),
      mobile: isMobileDevice(),
      input: inputSettings(),
      audioEnabled: location.pathname !== '/__scene-tests__' || params.has('audio'),
      settingsAvailable: location.pathname !== '/__scene-tests__' || params.has('audio'),
      logoutAvailable: !preview && !!m?.canLogout,
      language: i18n.language,
      installation: applicationInstallation(),
      surface: tableSurface(),
      tileArtwork: tileArtwork(),
      tileModel: tileModel(),
      sloppyDiscard: sloppyDiscard(),
      tileLabels: tileLabels(),
      fullDoraHighlight: fullDoraHighlight(),
      back: cosmetics().tileBack,
      backgrounds: selectedBackgrounds(),
      externalLoading: this.loadingReplay,
      loadingStatus:
        /^\/(replay|watch)(\/|$)/.test(location.pathname) || preview === 'replay-loading'
          ? this.status
          : undefined,
      status: this.status,
      watching: location.pathname.startsWith('/watch/') || this.previewWatching,
      ...(state?.currentMatchId
        ? tableData(state)
        : m && !this.watchRoute && !this.replayRoute
          ? menuData(m, this.menuAction)
          : { screen: 'status' }),
    });
    if (packet !== this.lastPacket) {
      this.lastPacket = packet;
      this.deliver(packet);
    }
  };
  private readonly show = (packet?: object, status = '', waiting = false) => {
    this.feedback.watchWaiting = waiting;
    if (this.disposed) return;
    this.screenAwake.setActive(!!packet || waiting);
    this.playback = !!packet;
    this.lastPacket = '';
    this.status = status;
    if (packet)
      this.deliver(
        JSON.stringify({
          zen: zenMode(),
          language: i18n.language,
          installation: applicationInstallation(),
          surface: tableSurface(),
          tileArtwork: tileArtwork(),
          tileModel: tileModel(),
          sloppyDiscard: sloppyDiscard(),
          tileLabels: tileLabels(),
          fullDoraHighlight: fullDoraHighlight(),
          back: cosmetics().tileBack,
          loadingStatus: /^\/replay(\/|$)/.test(location.pathname)
            ? i18n._t('Loading replay…')
            : undefined,
          ...packet,
        })
      );
    else this.schedule();
  };
  private stopViewing() {
    this.stop();
    this.replayRequest?.abort();
    this.replayRequest = undefined;
    this.replayRoute = undefined;
    this.replayExport = undefined;
    this.loadingReplay = false;
    this.stop = () => {};
    this.spectator = undefined;
    this.watchRoute = undefined;
    this.playback = false;
    this.feedback.watchWaiting = false;
    this.status = '';
    this.lastPacket = '';
  }
  private startWatching(route: { matchId: string; lobby: number }) {
    if (!spectatorMatchPattern.test(route.matchId)) return;
    this.stopViewing();
    this.menu?.stopWatch();
    this.watchRoute = route;
    this.show(undefined, i18n._t('Connecting to broadcast…'), true);
    const spectator = watch(this.show, {
      ...route,
      exit: () => this.history?.back(),
    });
    if (spectator) {
      this.spectator = spectator;
      this.stop = spectator.stop;
    }
  }
  private async startReplay(route: string) {
    this.stopViewing();
    this.menu?.stopWatch();
    this.replayRoute = route;
    const request = new AbortController();
    this.replayRequest = request;
    this.loadingReplay = true;
    this.show(undefined, i18n._t('Loading replay…'));
    try {
      const packet = await replay(new URL(route, location.origin), request.signal);
      await document.fonts.load('55px "Alice Regular"');
      if (
        this.disposed ||
        this.replayRequest !== request ||
        request.signal.aborted ||
        this.ownLiveMatch
      )
        return;
      this.loadingReplay = false;
      this.replayExport = packet.playback;
      this.show({ ...packet, canExportReplay: true });
    } catch (error) {
      if (this.disposed || this.replayRequest !== request || request.signal.aborted) return;
      console.error(error);
      this.loadingReplay = false;
      this.show(
        undefined,
        i18n._t('Unable to load replay. Check the URL and cross-origin access.')
      );
    }
  }
  async start() {
    try {
      if (
        import.meta.env.MODE === 'development' &&
        location.pathname === '/__multiplayer-tests__'
      ) {
        const { mountMultiplayerHarness } = await import('../app/testing/multiplayerHarness');
        this.menu = mountMultiplayerHarness(document.getElementById('skadi-root')!);
        this.unsubscribe = this.menu.subscribe(this.schedule);
        this.schedule();
        return;
      }
      if (location.pathname.startsWith('/watch/')) {
        this.show(undefined, i18n._t('Connecting to broadcast…'));
        const spectator = watch(this.show);
        if (spectator) {
          this.spectator = spectator;
          this.stop = spectator.stop;
        }
        return;
      }
      if (/^\/replay(\/|$)/.test(location.pathname)) {
        await this.startReplay(location.pathname + location.search + location.hash);
        return;
      }
      if (preview) {
        this.prepared = false;
        const { fixture, statusFixture } = await import('./preview');
        const status = statusFixture(preview);
        if (status) {
          this.previewWatching = status.watching;
          this.show(undefined, status.status, status.waiting);
          this.prepared = true;
          return;
        }
        if (preview.startsWith('replay-') || preview === 'watch-table') {
          const { previewReplay } = await import('../app/testing/replayPreview');
          const { replayFrame } = await import('../../Common/replay/model');
          const game = previewReplay(params.get('portrait') ?? 'female7');
          if (preview !== 'watch-table') this.replayExport = game;
          this.show({
            canExportReplay: !!this.replayExport,
            playback: {
              ...game,
              viewer: 101,
              players: game.players.map((p) => ({
                ...p,
                title: p.name,
                character: p.characterId,
                bot: false,
              })),
            },
            ...(preview === 'watch-table'
              ? {
                  watchTable: {
                    frame: replayFrame(game, game.rounds[0], 16),
                    round: 0,
                    honba: 0,
                    redDora: true,
                    tonpuusen: false,
                  },
                }
              : {}),
          });
          const { currentScene } = await import('../app/testing/sceneInspection');
          while (!currentScene()?.client.assets_ready())
            await new Promise<void>((resolve) => {
              requestAnimationFrame(() => resolve());
            });
          const client = currentScene()!.client;
          if (preview === 'replay-rounds') client.preview_activate('rounds');
          if (preview === 'replay-dead-wall') client.preview_activate('wall');
          if (preview === 'replay-results') {
            client.replay_seek(0, game.rounds[0].events.length);
            client.preview_activate('next');
          }
          if (preview === 'replay-table') client.preview_activate('play');
          this.prepared = true;
          return;
        }
        this.menu =
          location.pathname === '/__scene-tests__' || preview.startsWith('game-')
            ? (await import('../app/testing/scenePreview')).scenePreview()
            : fixture(
                preview,
                params.get('portrait') ??
                  (location.pathname === '/screen-preview' ? 'female7' : 'female1')
              );
        this.login = new LoginFrame(this.menu);
      } else {
        const m = new MenuModel(store, api, storage);
        this.menu = m;
        this.login = new LoginFrame(m);
        const menuUrl = location.pathname + location.search + location.hash;
        this.history = new BrowserHistory({
          read: () => ({
            ...m.navigation,
            modal: this.nativeNavigation?.read() ?? '',
            watch: this.watchRoute,
            replay: this.replayRoute,
          }),
          key: (n) =>
            JSON.stringify([
              n.screen === 'login'
                ? 'home'
                : n.screen === 'draw-result' && n.drawResult?.challenge
                  ? 'characters'
                  : n.screen,
              n.lobby,
              n.modal,
              n.watch?.matchId,
              n.replay,
            ]),
          url: (n) =>
            n.replay ??
            (n.watch ? '/watch/' + n.watch.matchId + '?lobby=' + n.watch.lobby : menuUrl),
          apply: (n) => {
            m.restoreNavigation(n);
            this.nativeNavigation?.apply(n.modal);
            if (n.watch) this.startWatching(n.watch);
            else if (n.replay) {
              if (n.replay !== this.replayRoute) void this.startReplay(n.replay);
            } else {
              this.stopViewing();
              this.schedule();
            }
          },
          canApply: (n) => m.canRestoreNavigation(n),
          locked: () =>
            this.ownLiveMatch ||
            m.pending ||
            !!m.issuedPhrase ||
            m.embeddedLoginLocked ||
            m.matchmakingLeaveConfirmation ||
            m.screen === 'welcome' ||
            this.nativeModalOpen ||
            !!m.drawResult?.challenge,
          guard: () => this.ownLiveMatch,
        });
        m.navigateBack = (destination) => {
          destination ??=
            m.screen === 'draw-result'
              ? (m.drawResult?.returnScreen ?? m.drawResult?.ticketType)
              : undefined;
          if (!destination) return !!this.history?.back();
          return !!this.history?.back({
            matches: (n) => n.screen === destination && !n.modal,
            fallback: {
              ...m.navigation,
              screen: destination,
              lobby: destination === 'lobby' ? m.currentLobby : 0,
              modal: '',
              drawResult: undefined,
            },
          });
        };
        await m.start();
      }
      this.nickname = new NicknameFrame(this.menu);
      this.unsubscribe = this.menu.subscribe(this.schedule);
      this.schedule();
      if (preview?.startsWith('game-')) {
        const { prepareGamePreview } = await import('../app/testing/gamePreview');
        await prepareGamePreview(
          this.menu,
          preview,
          params.get('portrait') ?? 'female7',
          params.get('action') ?? 'ron'
        );
      } else if (preview && location.pathname !== '/__scene-tests__') {
        const { prepareMenuPreview } = await import('./preview');
        await prepareMenuPreview(
          this.menu,
          preview,
          params.get('portrait') ??
            (location.pathname === '/screen-preview' ? 'female7' : 'female1')
        );
      }
      this.prepared = true;
    } catch (error) {
      console.error(error);
      this.loadingReplay = false;
      this.menu?.dispose();
      this.menu = undefined;
      this.show(
        undefined,
        i18n._t(
          location.pathname.startsWith('/replay')
            ? 'Unable to load replay. Check the URL and cross-origin access.'
            : 'Game unavailable'
        )
      );
    }
  }
  refresh = () => {
    i18n.sync();
    this.schedule();
  };
  obscure(value: boolean) {
    if (this.obscured === value) return;
    this.obscured = value;
    this.login?.setObscured(value);
  }
  command(raw: string) {
    const [cmd, ...args] = raw.split(':');
    const arg = args.join(':'),
      id = Number(arg),
      m = this.menu;
    if (cmd === 'language' && isLanguage(arg)) {
      i18n.select(arg);
      this.refresh();
      return;
    }
    if (cmd === 'tileArtwork' && isTileArtwork(arg)) {
      setTileArtwork(arg);
      return;
    }
    if (cmd === 'tileModel' && isTileModel(arg)) {
      setTileModel(arg);
      return;
    }
    if (cmd === 'sloppyDiscard' && ['on', 'off'].includes(arg)) {
      setSloppyDiscard(arg === 'on');
      return;
    }
    if (cmd === 'fullDoraHighlight') {
      setFullDoraHighlight(!fullDoraHighlight());
      return;
    }
    if (cmd === 'tileLabels') {
      setTileLabels(!tileLabels());
      return;
    }
    if (cmd === 'input' && (arg === 'rightClick' || arg === 'doubleClick')) {
      setGameInputSetting(arg, !gameInputSettings()[arg]);
      this.refresh();
      return;
    }
    if (cmd === 'zen' && m && !m.store.redux.getState().currentMatchId) {
      setZenMode(!zenMode());
      location.reload();
      return;
    }
    if (cmd === 'fullscreen') {
      void document.documentElement
        .requestFullscreen?.()
        .then(() =>
          (
            screen.orientation as ScreenOrientation & { lock?: (v: string) => Promise<void> }
          ).lock?.('landscape')
        )
        .catch(() => {});
      return;
    }
    if (cmd === 'install') {
      void installApplication();
      return;
    }
    if (cmd === 'exit') {
      if (import.meta.env.MODE === 'development' && preview) {
        void import('../app/testing/screenPreviewCatalog').then(({ navigatePreview }) =>
          navigatePreview('home')
        );
        return;
      }
      if (this.spectator) this.spectator.exit();
      else if (this.replayRoute && this.history?.back()) return;
      else location.assign('/');
      return;
    }
    if (cmd === 'retryLoad') {
      if (this.replayRoute) void this.startReplay(this.replayRoute);
      else location.reload();
      return;
    }
    if (cmd === 'exportReplay') {
      if (this.replayExport) {
        const file = tenhou6Only(encodeTenhou6(this.replayExport));
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(file) + '\n'], { type: 'application/json' })
        );
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      return;
    }
    if (cmd === 'tenhou6') {
      if (replayIdPattern.test(arg)) {
        const url = new URL(`/replays/${arg}.tenhou6.json`, import.meta.env.VITE_NJORD_URL);
        window.open(url.href, '_blank', 'noopener');
      }
      return;
    }
    if (cmd === 'copy' || cmd === 'link') {
      if (!URL.canParse(arg, location.origin)) return;
      const url = new URL(arg, location.origin);
      if (!['https:', 'http:'].includes(url.protocol)) return;
      // Keep the standalone preview port when opening canonical replay links.
      if (url.pathname.startsWith('/replay/') && url.hostname === location.hostname)
        url.host = location.host;
      if (
        cmd === 'link' &&
        import.meta.env.MODE === 'development' &&
        preview &&
        (url.pathname.startsWith('/watch/') || url.pathname.startsWith('/replay/'))
      ) {
        void import('../app/testing/screenPreviewCatalog').then(({ navigatePreview }) =>
          navigatePreview(url.pathname.startsWith('/watch/') ? 'watch-table' : 'replay-table')
        );
        return;
      }
      if (cmd === 'copy') {
        const field = url.pathname.startsWith('/watch/') ? 'watchCopyStatus' : 'sessionCopyLabel';
        void copyText(url.href).then(
          () =>
            this.showFeedback({
              [field]: field === 'watchCopyStatus' ? 'Watch link copied' : 'Copied',
            }),
          () => this.showFeedback({ [field]: 'Copy unavailable' })
        );
        clearTimeout(this.resetCopy);
        this.resetCopy = setTimeout(() => this.showFeedback({ [field]: '' }), 1800);
      } else if (url.origin === location.origin && /^\/replay(\/|$)/.test(url.pathname)) {
        if (m && this.history) {
          if (this.ownLiveMatch || m.pending) return;
          void this.startReplay(url.pathname + url.search + url.hash);
          this.history.sync();
        } else location.assign(url.href);
      } else window.open(url.href, '_blank', 'noopener');
      return;
    }
    if (this.spectator && cmd === 'continue') this.spectator.close();
    if (!m) return;
    if (!m.pending) this.menuAction = raw;
    const dispatch = (type: string, payload?: unknown) =>
      m.store.dispatch({ type, payload } as AppActionTypes);
    switch (cmd) {
      case 'logout':
        m.logout(() => {
          const guest = readGuestSession();
          if (guest) saveGuestSession({ ...guest, autoLogin: false });
          storage.deleteAuthToken().deletePersonId().deleteEventId();
          api.setCredentials(0, '');
          this.dispose();
          location.replace('/');
        });
        break;
      case 'welcome-next':
        void m.advanceWelcome(Number(arg));
        break;
      case 'games':
      case 'achievements':
      case 'game-history':
        m.selectProfileTab(cmd);
        break;
      case 'open':
        m.open(args[0] as MenuScreen);
        break;
      case 'account-retry':
        void m.refreshAccount();
        break;
      case 'profile-retry':
        void m.refreshProfile();
        break;
      case 'change-nickname':
        this.nickname?.open();
        break;
      case 'lobby-players':
        m.toggleOnlinePlayers();
        break;
      case 'lobby-players-refresh':
        m.refreshOnlinePlayers();
        break;
      case 'lobby-mute':
        m.muteLobbyPlayer(Number(arg));
        break;
      case 'claim-achievement':
        void m.claimAchievement(arg);
        break;
      case 'back':
        m.back();
        break;
      case 'login':
        m.openLogin();
        break;
      case 'register':
        // Gallery actions stay local; real registration belongs to Forseti.
        if (import.meta.env.MODE === 'development' && preview) break;
        window.open(
          env.urls.forseti + (m.guest ? '/profile/signup' : '/profile/complete'),
          '_blank',
          'noopener'
        );
        break;
      case 'guest':
        void m.loginGuest();
        break;
      case 'lobby':
        m.openLobby(id);
        break;
      case 'friendly':
        m.openFriendly();
        break;
      case 'friendly-retry':
        m.openFriendly(m.friendlyTarget);
        break;
      case 'friendly-ready':
        m.readyFriendly();
        break;
      case 'friendly-start':
        m.startFriendly();
        break;
      case 'friendly-add-bot':
        m.setFriendlyBot(id, true);
        break;
      case 'friendly-remove-bot':
        m.setFriendlyBot(id, false);
        break;
      case 'friendly-link': {
        const link = m.friendlyLink;
        if (link)
          void copyText(link)
            .then(() => {
              if (
                this.disposed ||
                this.menu !== m ||
                m.screen !== 'friendly' ||
                m.friendlyLink !== link
              )
                return;
              clearTimeout(this.resetFriendlyCopy);
              m.friendlyLinkCopied = true;
              m.changed();
              this.resetFriendlyCopy = setTimeout(() => {
                this.resetFriendlyCopy = undefined;
                if (this.disposed || this.menu !== m || m.friendlyLink !== link) return;
                m.friendlyLinkCopied = false;
                m.changed();
              }, 5000);
            })
            .catch(() => {
              if (
                this.disposed ||
                this.menu !== m ||
                m.screen !== 'friendly' ||
                m.friendlyLink !== link
              )
                return;
              m.error = () => i18n._t('Unable to copy the join link.');
              m.changed();
            });
        break;
      }
      case 'join':
        m.matchmaking();
        break;
      case 'ai':
        m.matchmaking(true);
        break;
      case 'cancel':
        m.cancelMatchmaking();
        break;
      case 'matchmaking-stay':
      case 'matchmaking-leave':
        m.resolveMatchmakingExit(cmd === 'matchmaking-leave');
        break;
      case 'tour':
        m.readyTournament();
        break;
      case 'watch':
        m.openWatch();
        break;
      case 'spectate':
        if (import.meta.env.MODE === 'development' && preview) {
          void import('../app/testing/screenPreviewCatalog').then(({ navigatePreview }) =>
            navigatePreview('watch-table')
          );
          break;
        }
        this.startWatching({ matchId: arg, lobby: m.currentLobby });
        this.history?.sync();
        break;
      case 'draft':
        m.drafts.set(Number(args[0]), args.slice(1).join(':'));
        break;
      case 'chat':
        m.drafts.set(m.currentLobby, arg);
        m.sendChat();
        break;
      case 'events-retry':
        void m.refreshEvents();
        break;
      case 'refill':
        void m.refill();
        break;
      case 'meet':
        if (m.acquired) {
          m.screen = 'characters';
          m.viewed = m.acquired;
          m.changed();
        }
        break;
      case 'view':
        if (m.viewed === arg) void m.select(arg);
        else {
          m.viewed = arg;
          m.changed();
        }
        break;
      case 'select':
        m.viewed = arg;
        m.changed();
        void m.select(arg);
        break;
      case 'outfit':
        void m.outfit(arg, false);
        break;
      case 'give':
        void m.contributeOutfit(arg);
        break;
      case 'shop':
        m.shopKind = arg as MenuModel['shopKind'];
        m.changed();
        break;
      case 'buy':
      case 'equip':
        void m.shopAction(arg, cmd === 'buy');
        break;
      case 'tool':
        void m.buyMagicTool(arg as MagicToolId);
        break;
      case 'spend':
      case 'purchase':
        m.draw(cmd === 'spend' ? 'spend' : 'buy', arg as 'SILVER' | 'GOLD');
        break;
      case 'retry':
        if (m.retry) void m.ticketAction(m.retry);
        break;
      case 'challenge':
        void m.startCharacterChallenge();
        break;
      case 'declineChallenge':
      case 'ack':
        void m.resolveCharacterChallenge(cmd === 'declineChallenge');
        break;
      case 'message':
        void m.openMessage(id);
        break;
      case 'claim':
        void m.claimMessage();
        break;
      case 'ready':
        dispatch('EGRESS_READY_TO_PLAY');
        break;
      case 'continue':
        dispatch('EGRESS_CONFIRM');
        break;
      case 'dismiss':
        dispatch('DISMISS_SESSION_RESULTS');
        break;
      case 'forfeit':
        dispatch('EGRESS_LEAVE_CHALLENGE');
        break;
      case 'leave-ai':
        dispatch('EGRESS_LEAVE_AI');
        break;
      case 'sticker':
        dispatch('EGRESS_SEND_STICKER', { stickerId: arg });
        break;
      case 'auto':
        dispatch('TOGGLE_AUTOMATION', arg);
        break;
      case 'tile':
        dispatch('EGRESS_DISCARD_TILE', { tile: id });
        break;
      case 'clear':
        dispatch('CLEAR_USER_ACTIONS');
        break;
      case 'pass':
        dispatch('EGRESS_PASS');
        break;
      case 'decline':
        dispatch('DECLINE_MELDS');
        break;
      case 'riichi':
        dispatch('TOGGLE_RIICHI');
        break;
      case 'tsumo':
      case 'ron':
      case 'abort':
        dispatch('EGRESS_DECLARE_' + cmd.toUpperCase());
        break;
      case 'meld': {
        const meld = JSON.parse(arg);
        dispatch('EGRESS_DECLARE_' + meld.type.toUpperCase(), { meld });
        dispatch('CLEAR_USER_ACTIONS');
        break;
      }
      case 'present':
      case 'timeout':
        dispatch(cmd === 'present' ? 'EGRESS_DECISION_PRESENTED' : 'EGRESS_DECISION_TIMEOUT', {
          requestId: id,
        });
        break;
    }
  }
  dispose() {
    this.disposed = true;
    this.screenAwake.dispose();
    this.stop();
    this.replayRequest?.abort();
    this.unsubscribe();
    for (const unsubscribe of this.preferenceSubscriptions) unsubscribe();
    this.history?.dispose();
    this.stopReplayCheck?.();
    clearTimeout(this.resetCopy);
    clearTimeout(this.resetFriendlyCopy);

    this.login?.dispose();
    this.nickname?.dispose();
    this.menu?.dispose();
  }
}
