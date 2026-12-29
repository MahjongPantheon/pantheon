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

import { shopItems, defaultShopItems } from '../../../Common/shop';
import {
  OnlineShopCollection,
  OnlineAccount,
  OnlineCharacterCollection,
  OnlineCharacterChallenge,
  type OnlineTicketRequest,
} from 'tsclients/proto/frey.pb';
import { GamingProfile } from 'tsclients/proto/mimir.pb';
import { PlatformType } from 'tsclients/proto/atoms.pb';
import { ClientStore } from '../backend/store';
import { MenuModel, type MenuScreen } from '../gui/application/MenuModel';
import { characterName } from '../i18n/characters';
import { portraitFraming } from '../gui/overlay/characters/portraitFraming';
import { guestIdBoundary } from '../../../Common/guests';
import { Storage } from '../../../Common/storage';
import {
  emptyGamingCounters,
  gamingAchievements,
  gamingAchievementReward,
} from '../../../Common/gaming/model';
import { isMobileDevice } from '../platform';
import { navigatePreview, type PreviewScreen } from './screenPreviewCatalog';
import type { LobbyRules } from '../../../Common/lobbyRules';
import type { FriendlyRoom } from '../../../Common/friendlyMatch';
import { practiceBotName } from '../../../Common/botPool';

const previewHumans = Object.keys(portraitFraming);
const eventLobbyRules: LobbyRules = {
  title: 'Preview event rules',
  startPoints: 30000,
  goalPoints: 35000,
  uma: [15000, 5000, -5000, -15000],
  oka: 0,
  equalizeUma: true,
  excludedYaku: [],
  playAdditionalRounds: false,
  riichiGoesToWinner: true,
  atamahane: false,
  tobi: false,
  kazoeYakuman: true,
  kiriageMangan: false,
  kuitan: true,
  akadora: false,
  agariyame: true,
  stackingYakumans: true,
  nagashiMangan: false,
  yakuWithPao: ['daisangen', 'daisuushi'],
  tonpuusen: true,
};

/** All state stays in this frame. No real credentials, API clients or socket middleware. */
export function menuPreview(screen: PreviewScreen, portrait: string) {
  const store = new ClientStore();
  const personId = screen === 'guest' ? guestIdBoundary - 1 : 101;
  const token = 'development-preview';
  const credentials = new Storage();
  const values = new Map<string, unknown>();
  credentials.setStrategy({
    get: (key) => values.get(key),
    set: (key, _type, value) => {
      values.set(key, value);
    },
    clear: () => values.clear(),
    delete: (key) => {
      values.delete(key);
    },
  });
  credentials.setPersonId(personId);
  credentials.setAuthToken(token);
  const selected = portrait.replace(/_bond$/, '');
  const collection = OnlineCharacterCollection.initialize({
    characters: previewHumans.map((id) => ({ id })),
    selectedCharacterId: selected === 'charbot' ? 'female1' : selected,
    ownedCharacterIds: [...previewHumans],
    gems: 12,
    outfitPrice: 20,
    unlockedBondCharacterIds: previewHumans.filter((id) => id !== selected),
    activeBondCharacterIds: portrait.endsWith('_bond') ? [selected] : [],
    outfitProgress: [{ characterId: selected, spentGems: 7 }],
    ticketOffers: [
      { type: 'SILVER', price: 12000, successPercent: 15 },
      { type: 'GOLD', price: 18000, successPercent: 25 },
    ],
  });
  if (portrait.endsWith('_bond')) collection.unlockedBondCharacterIds.push(selected);
  // Show the invitation odds on silver and the full-team conversion on gold.
  const guest = selected === 'female3' ? 'female4' : 'female3';
  if (screen === 'silver') {
    collection.ownedCharacterIds = previewHumans.filter((id) => id !== guest);
    collection.unlockedBondCharacterIds = collection.unlockedBondCharacterIds.filter(
      (id) => id !== guest
    );
  }
  const shop = OnlineShopCollection.initialize({
    items: shopItems,
    gems: 12,
    magicToolOffers: [
      { id: 'silverTicket', price: 12000 },
      { id: 'goldTicket', price: 18000 },
      { id: 'crystal', price: 3000 },
    ],
    ownedItemIds: [
      ...defaultShopItems,
      'stick:fish',
      'surface:2',
      'background:above-the-cloudline',
      'background:before-the-break',
    ],
    selectedItemIds: [...defaultShopItems, 'background:above-the-cloudline'],
  });
  const account = OnlineAccount.initialize({
    coins: 12345,
    silverTickets: 3,
    goldTickets: 1,
    canRefillCoins: true,
    welcomeCompleted: true,
    rating: { personId, rating: 12345, rank: 'GRANDMASTER' },
  });
  const profile = GamingProfile.initialize({
    rating: account.rating,
    rankMin: 100,
    rankMax: 300,
    matches: 48,
    riichiWins: 22,
    openWins: 12,
    damatenWins: 8,
    places: [19, 13, 10, 6],
    windWins: [10, 13, 12, 7],
    placements: Array.from({ length: 16 }, (_, i) => ({
      matchId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      number: 48 - i,
      place: (i % 4) + 1,
      score: [42000, 28000, 18000, 12000][i % 4],
      finishedAt: new Date(Date.UTC(2026, 11, 1, 12 - i)).toISOString(),
    })),
    bestHand: JSON.stringify({
      playerId: personId,
      wind: 0,
      style: 'riichi',
      han: 5,
      fu: 40,
      yakuman: 0,
      yaku: { 31: 2, 50: 1, 53: 2 },
      dora: 2,
      value: 8000,
      hand: [0, 4, 8, 24, 28, 32, 36, 40, 44, 80, 84, 88, 124],
      winningTile: 125,
      melds: [],
      players: [personId, 102, 103, 104],
      indicators: [120],
      ura: [96],
      round: 0,
      tsumo: false,
      redDora: true,
    }),
    achievements: gamingAchievements({
      ...emptyGamingCounters(),
      matches: 48,
      places: [19, 13, 10, 6],
      winds: [10, 13, 12, 7],
      dora: 90,
      yakumans: { 1: 1 },
    }).map((item) => ({
      ...item,
      unlockedAt: item.progress >= item.target ? '2026-12-01T12:00:00Z' : '',
    })),
  });
  const events = [
    {
      id: 21,
      title: 'Evening mahjong',
      description: 'Friendly online games',
      isOnline: true,
      platformId: PlatformType.PLATFORM_TYPE_PANTHEON,
    },
    {
      id: 22,
      title: 'Winter tournament',
      description: 'Synchronized tables',
      isOnline: true,
      platformId: PlatformType.PLATFORM_TYPE_PANTHEON,
    },
    ...[
      'Weekend riichi',
      'Beginner-friendly games',
      'Friday night league',
      'Autumn open',
      'Players club meetup',
      'Regional championship qualifiers for the northern and eastern mahjong clubs',
      'International winter riichi mahjong championship — open tables for players from every time zone',
      'Wednesday evening practice sessions for new players learning tournament rules and table etiquette',
      'Community anniversary celebration with friendly games, team challenges and a final round for everyone',
      'The metropolitan mahjong association invites all neighboring clubs to the annual interregional championship and beginners showcase',
    ].map((title, index) => ({
      id: 23 + index,
      title,
      description: 'Local preview event',
      isOnline: true,
      platformId: PlatformType.PLATFORM_TYPE_PANTHEON,
    })),
  ];
  // An unimplemented action fails locally instead of accidentally reaching a service.
  const api = new Proxy({} as ConstructorParameters<typeof MenuModel>[1], {
    get: (_target, method) => {
      if (method === 'setCredentials') return () => {};
      if (method === 'getLoginIdentity')
        return async () => ({ codeAccount: false, email: 'preview@example.org' });
      if (method === 'completeOnlineWelcome') return async () => ({ success: true });
      if (method === 'getOnlineAccount' || method === 'refillOnlineCoins')
        return async () => account;
      if (method === 'getOnlineCharacters') return async () => collection;
      if (method === 'buyOnlineTicket' || method === 'spendOnlineTicket')
        return async ({ type }: OnlineTicketRequest) => {
          const key = type === 'SILVER' ? 'silverTickets' : 'goldTickets';
          if (method === 'buyOnlineTicket') {
            const offer = collection.ticketOffers.find((item) => item.type === type);
            if (!offer || account.coins < offer.price) throw new Error('Insufficient coins');
            account.coins -= offer.price;
            account[key]++;
            return { account, collection };
          }
          if (!account[key]) throw new Error('No tickets');
          account[key]--;
          const missing = previewHumans.find((id) => !collection.ownedCharacterIds.includes(id));
          if (missing)
            return {
              account,
              collection,
              characterChallenge: challenge('OFFERED', missing),
              awardedGems: 0,
            };
          collection.gems += 2;
          shop.gems = collection.gems;
          return { account, collection, awardedGems: 2 };
        };
      if (method === 'getOnlineShop') return async () => shop;
      if (method === 'buyOnlineMagicTool')
        return async (payload: { itemId: string }) => {
          const offer = shop.magicToolOffers.find((item) => item.id === payload.itemId);
          if (!offer || account.coins < offer.price) throw new Error('Insufficient coins');
          account.coins -= offer.price;
          if (payload.itemId === 'silverTicket') account.silverTickets++;
          else if (payload.itemId === 'goldTicket') account.goldTickets++;
          else collection.gems++;
          shop.gems = collection.gems;
          return { account: { ...account }, collection: { ...collection } };
        };
      if (method === 'getGamingProfile') return async () => profile;
      if (method === 'claimGamingAchievement')
        return async (id: string) => {
          await new Promise((resolve) => {
            setTimeout(resolve, 300);
          });
          const achievement = profile.achievements.find((item) => item.id === id);
          if (!achievement?.unlockedAt) throw new Error('Achievement is not unlocked');
          if (!achievement.claimedAt) {
            achievement.claimedAt = new Date().toISOString();
            account.coins += gamingAchievementReward;
          }
          return {
            profile: GamingProfile.initialize(profile),
            account: OnlineAccount.initialize(account),
          };
        };
      if (method === 'getMyEvents') return async () => ({ events });
      if (method === 'getPersonalInfo') return async () => ({ title: 'Preview player' });
      if (method === 'selectOnlineCharacter')
        return async (characterId: string) => {
          collection.selectedCharacterId = characterId;
          return { ...collection };
        };
      if (method === 'selectOnlineOutfit')
        return async (characterId: string, bond: boolean) => {
          collection.activeBondCharacterIds = bond ? [characterId] : [];
          return { ...collection };
        };
      return async () => {
        throw new Error('This action is unavailable in the local screen preview.');
      };
    },
  });
  const model = new MenuModel(store, api, credentials, async () => ({
    name: ['Preview player', 'Player 2', 'Player 3', 'Player 4'],
    sc: [35600, 0, 16400, 0, 25000, 0, 25000, 0],
  }));
  model.authenticated = true;
  model.registeredAccount = true;
  model.nickname = screen === 'guest' ? 'NoName' : 'Preview player';
  model.account = screen === 'guest' ? undefined : account;
  model.collection = collection;
  model.shop = shop;
  if (screen === 'guest') collection.selectedCharacterId = 'female1';
  model.profile = profile;
  model.events = events;
  if (screen === 'home-no-events') model.events = [];
  model.eventsLoaded = true;
  if (screen === 'event-lobby' || screen.startsWith('tournament-')) model.currentLobby = 22;
  model.playingTables = 123;
  model.viewed = collection.selectedCharacterId;
  const open = model.open.bind(model);
  model.open = (next: MenuScreen, shopKind) => {
    if (next === 'shop') {
      open(next, shopKind);
      return;
    }
    if (next === 'events' && !model.hasEventLobbies) return;
    model.screen = next;
    model.changed();
  };
  model.openLobby = (id: number) => {
    model.currentLobby = id;
    model.open('lobby');
  };
  model.openWatch = () => model.open('watch');
  const friendly = (): FriendlyRoom => ({
    id: '00000000-0000-4000-8000-000000000001',
    ownerId: personId,
    revision: 1,
    status: 'waiting' as const,
    players: ['female1', 'female2', 'male1', 'female5_bond'].map((characterId, slot) => ({
      id: slot === 0 ? personId : 1000 + slot,
      name: slot === 0 ? model.nickname : `Player ${slot + 1}`,
      characterId,
      bondUnlocked: characterId.endsWith('_bond'),
      ready: slot === 1 || slot === 3,
      onlineRating: {
        personId: slot === 0 ? personId : 1000 + slot,
        rank: 'NOVICE' as const,
        rating: 125 * (slot + 1),
      },
    })),
  });
  model.openFriendly = () => {
    model.screen = 'friendly';
    store.dispatch({ type: 'INGRESS_FRIENDLY_ROOM', payload: friendly() });
    store.dispatch({ type: 'SET_CONNECTION_STATUS', payload: { connected: true } });
    model.changed();
  };
  model.readyFriendly = () => {
    const room = store.redux.getState().friendlyRoom;
    if (room)
      store.dispatch({
        type: 'INGRESS_FRIENDLY_ROOM',
        payload: {
          ...room,
          revision: room.revision + 1,
          players: room.players.map((player) =>
            player?.id === personId ? { ...player, ready: !player.ready } : player
          ),
        },
      });
  };
  model.setFriendlyBot = (slot, bot) => {
    const room = store.redux.getState().friendlyRoom;
    if (!room) return;
    const id = [-1, -2, -3].find(
      (candidate) => !room.players.some((player) => player?.id === candidate)
    )!;
    store.dispatch({
      type: 'INGRESS_FRIENDLY_ROOM',
      payload: {
        ...room,
        revision: room.revision + 1,
        players: room.players.map((player, index) =>
          index !== slot
            ? player
            : bot
              ? {
                  id,
                  name: practiceBotName(id)!,
                  characterId: 'charbot',
                  bot: true,
                  botKey: `preview-bot-${room.revision + 1}-${slot}`,
                  ready: true,
                }
              : null
        ),
      },
    });
  };
  model.readyTournament = () => {
    const current = store.redux.getState().tournamentLobby;
    if (!current || !['seated', 'waiting'].includes(current.phase)) return;
    const ready = !current.ready;
    store.dispatch({
      type: 'INGRESS_TOURNAMENT_LOBBY',
      payload: {
        ...current,
        ready,
        players: current.players.map((player) =>
          player.id === personId ? { ...player, ready } : player
        ),
      },
    });
    model.changed();
  };
  model.refresh = async () => {};
  model.login = async () => model.open('home');
  model.loginGuest = async () => {
    credentials.setPersonId(guestIdBoundary - 1);
    model.nickname = 'NoName';
    model.account = undefined;
    model.open('lobby');
  };
  model.register = async () => {
    model.issuedPhrase = 'CID101-8af84-837589d9e90f7';
    model.changed();
  };
  model.finishRegistration = () => {
    model.issuedPhrase = '';
    model.codeAccount = true;
    model.open('home');
  };
  model.startCharacterChallenge = async () => {
    navigatePreview('game-challenge');
  };
  model.resolveCharacterChallenge = async (decline = false) => {
    const result = decline
      ? challenge('DECLINED', model.drawResult?.characterId ?? selected)
      : model.drawResult?.challenge;
    const won = result?.status === 'WON';
    if (decline && result) {
      collection.gems += result.awardedGems;
      collection.characterChallenge = result;
      model.drawResult = { ...model.drawResult!, challenge: result, gems: result.awardedGems };
      model.changed();
      return;
    }
    collection.characterChallenge = undefined;
    model.drawResult =
      !won && result && result.awardedGems > 0
        ? {
            gems: result.awardedGems,
            ticketType: model.drawResult?.ticketType ?? 'SILVER',
            returnScreen: 'home',
          }
        : undefined;
    model.acquired = won ? result.characterId : undefined;
    model.viewed = won ? result.characterId : collection.selectedCharacterId;
    model.returnScreen = 'home';
    model.screen = won ? 'characters' : model.drawResult ? 'draw-result' : 'home';
    model.changed();
  };
  model.contributeOutfit = async (id) => {
    if (collection.gems < 1 || collection.unlockedBondCharacterIds.includes(id)) return;
    const progress = collection.outfitProgress.find((entry) => entry.characterId === id);
    const spent = Math.min(1, collection.gems, collection.outfitPrice - (progress?.spentGems ?? 0));
    collection.gems -= spent;
    collection.outfitProgress = [
      ...collection.outfitProgress.filter((entry) => entry.characterId !== id),
      { characterId: id, spentGems: (progress?.spentGems ?? 0) + spent },
    ];
    if ((progress?.spentGems ?? 0) + spent >= collection.outfitPrice) {
      collection.unlockedBondCharacterIds.push(id);
      collection.activeBondCharacterIds.push(id);
    }
    model.changed();
  };
  model.sendChat = () => {
    if (model.currentLobby === 0 || isMobileDevice()) return;
    const message = model.drafts.get(model.currentLobby)?.trim();
    if (message)
      store.dispatch({
        type: 'INGRESS_LOBBY_CHAT_MESSAGE',
        payload: { lobby: model.currentLobby, from: personId, message, title: model.nickname },
      });
    model.drafts.set(model.currentLobby, '');
    model.changed();
  };
  function challenge(status: OnlineCharacterChallenge['status'], id = selected) {
    return OnlineCharacterChallenge.initialize({
      id: 'development-preview',
      characterId: id,
      status,
      matchId: status === 'PLAYING' ? 'preview-match' : '',
      playerScore: status === 'WON' ? 35000 : 18000,
      targetScore: 28000,
      awardedGems: status === 'LOST' ? 5 : status === 'DECLINED' ? 2 : 0,
    });
  }
  const initial = store.redux.getState();
  store.dispatch({
    type: 'REPLAY_STATE',
    payload: {
      ...initial,
      auth: { playerId: personId, token },
      lobby: {
        current: model.currentLobby,
        usersOnline: 18,
        usersWaiting: 3,
        rules: model.currentLobby > 0 ? eventLobbyRules : undefined,
      },
      ...(screen === 'event-lobby'
        ? { lobbyChatModeration: { lobby: model.currentLobby, canModerate: true, muted: false } }
        : {}),
      ...(screen === 'menu-error' ? { lobbyEnterError: 'preview-connection' } : {}),
      lobbyChatMessages:
        screen === 'guest'
          ? []
          : [
              {
                from: 102,
                title: characterName(collection.characters[6].id),
                message: 'Hello! Ready for another game?',
              },
              { from: personId, title: model.nickname, message: 'Good luck, everyone 🙂' },
            ],
    },
  });
  if (screen === 'event-lobby') {
    store.dispatch({
      type: 'INGRESS_TOURNAMENT_LOBBY',
      payload: {
        lobby: model.currentLobby,
        isTournament: false,
        seatingId: '',
        phase: 'none',
        deadline: 0,
        tableIndex: 0,
        ready: false,
        players: [],
      },
    });
    let players = [
      { id: 102, name: 'Zulu', muted: false },
      { id: 103, name: 'alpha', muted: false },
      { id: 104, name: 'Beta', muted: false },
      { id: personId, name: model.nickname, muted: false },
      ...Array.from({ length: 30 }, (_, i) => ({
        id: 200 + i,
        name: `Player ${i + 1}`,
        muted: false,
      })),
    ];
    model.refreshOnlinePlayers = () => {
      if (model.onlinePlayersOpen)
        store.dispatch({
          type: 'INGRESS_LOBBY_PLAYERS',
          payload: { lobby: model.currentLobby, players },
        });
    };
    model.muteLobbyPlayer = (id) => {
      const player = players.find((item) => item.id === id);
      if (!model.canModerateLobby || !player) return;
      const muted = !player.muted;
      players = players.map((item) => (item.id === id ? { ...item, muted } : item));
      store.dispatch({
        type: 'INGRESS_LOBBY_PLAYER_MUTE',
        payload: { lobby: model.currentLobby, personId: id, muted },
      });
    };
  }
  const menuScreens: Partial<Record<PreviewScreen, MenuScreen>> = {
    friendly: 'friendly',
    'friendly-bots': 'friendly',
    welcome: 'welcome',
    'welcome-haruka': 'welcome',
    'welcome-team': 'welcome',
    login: 'login',
    'login-code': 'login',
    'login-error': 'login',
    register: 'register',
    events: 'events',
    lobby: 'lobby',
    guest: 'lobby',
    'lobby-search': 'lobby',
    'event-lobby': 'lobby',
    'menu-error': 'lobby',
    'tournament-seated': 'lobby',
    'tournament-waiting': 'lobby',
    'tournament-playing': 'lobby',
    'tournament-unseated': 'lobby',
    'tournament-finished': 'lobby',
    'watch-list': 'watch',
    'watch-empty': 'watch',
    'shop-sticks': 'shop',
    'shop-backs': 'shop',
    'shop-backgrounds': 'shop',
    'shop-surfaces': 'shop',
    'shop-magic-tools': 'shop',
    characters: 'characters',
    'characters-locked': 'characters',
    outfit: 'characters',
    silver: 'SILVER',
    gold: 'GOLD',
    profile: 'profile',
    achievements: 'profile',
    'profile-history': 'profile',
    'profile-loading': 'profile',
    'profile-error': 'profile',
  };
  model.screen = menuScreens[screen] ?? 'home';
  if (screen === 'friendly') model.openFriendly();
  if (screen === 'friendly-bots') {
    model.openFriendly();
    const room = store.redux.getState().friendlyRoom!;
    store.dispatch({
      type: 'INGRESS_FRIENDLY_ROOM',
      payload: {
        ...room,
        revision: room.revision + 1,
        players: [room.players[0], null, null, null],
      },
    });
    model.setFriendlyBot(1, true);
  }
  if (model.screen === 'welcome') {
    model.welcomePage = screen === 'welcome-team' ? 2 : screen === 'welcome-haruka' ? 1 : 0;
  }
  if (screen === 'shop-backs') model.shopKind = 'tileBack';
  if (screen === 'shop-backgrounds') model.shopKind = 'background';
  if (screen === 'shop-surfaces') model.shopKind = 'tableSurface';
  if (screen === 'shop-magic-tools') {
    model.shopKind = 'magicTools';
    account.coins = 18345;
  }
  if (model.screen === 'login' || model.screen === 'register') model.authenticated = false;
  if (screen === 'login-code') model.loginMode = 'code';
  if (screen === 'login-error') model.error = 'Unable to log in. Please check your credentials.';
  if (screen === 'home-code') model.codeAccount = true;
  if (screen === 'lobby-search') model.matchmaking();
  if (screen === 'characters-locked')
    collection.ownedCharacterIds = previewHumans.filter((id) => id !== selected);
  if (screen === 'achievements') model.profileTab = 'achievements';
  if (screen === 'profile-history') model.profileTab = 'game-history';
  if (screen === 'profile-loading' || screen === 'profile-error') model.profile = undefined;
  if (screen === 'profile-loading') model.profileLoading = true;
  if (screen === 'profile-error')
    model.profileError = 'Unable to load gaming profile. Please try again.';
  if (screen === 'watch-list')
    model.watchGames = Array.from({ length: 6 }, (_, index) => ({
      matchId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      lobbyId: 0,
      delaySeconds: 300,
      round: index,
      honba: index % 3,
      ...(index === 2 ? { friendly: true } : {}),
      players: [101, 102, 103, 104].map((id, seat) => ({
        id,
        name: characterName(collection.characters[seat].id),
        characterId: previewHumans[seat],
      })),
    }));
  if (screen.startsWith('tournament-')) {
    const ready = screen !== 'tournament-seated';
    const unseated = screen === 'tournament-unseated';
    const noTable = unseated || screen === 'tournament-finished';
    store.dispatch({
      type: 'INGRESS_TOURNAMENT_LOBBY',
      payload: {
        lobby: 22,
        isTournament: true,
        seatingId: unseated ? '' : 'preview-seating',
        phase: unseated
          ? 'none'
          : screen === 'tournament-seated'
            ? 'seated'
            : screen === 'tournament-waiting'
              ? 'waiting'
              : 'running',
        deadline: Date.now() + 180000,
        tableIndex: noTable ? 0 : 1,
        ready,
        players: (noTable ? [] : [personId, 102, 103, 104]).map((id, i) => ({
          id,
          name: i === 0 ? model.nickname : `Player ${i + 1}`,
          ready: i === 0 ? ready : screen !== 'tournament-waiting' || i !== 3,
          bot: false,
        })),
      },
    });
  }
  if (screen.startsWith('reward-') || screen.startsWith('challenge-')) {
    const statuses = {
      'challenge-offer': 'OFFERED',
      'challenge-resume': 'PLAYING',
      'challenge-won': 'WON',
      'challenge-lost': 'LOST',
      'challenge-declined': 'DECLINED',
    } as const;
    const status = statuses[screen as keyof typeof statuses];
    model.screen = 'draw-result';
    model.drawResult = {
      ticketType: 'SILVER',
      gems: status === 'LOST' ? 5 : status === 'DECLINED' ? 2 : screen === 'reward-gems' ? 1 : 0,
      ...(screen !== 'reward-gems' ? { characterId: selected } : {}),
      ...(status ? { challenge: challenge(status) } : {}),
    };
    if (status) collection.selectedCharacterId = selected === 'female1' ? 'female2' : 'female1';
    if (status && status !== 'WON')
      collection.ownedCharacterIds = previewHumans.filter((id) => id !== selected);
  }
  const backStack: MenuModel['navigation'][] = [];
  let currentNavigation = model.navigation;
  model.subscribe(() => {
    const next = model.navigation;
    if (next.screen !== currentNavigation.screen || next.lobby !== currentNavigation.lobby)
      backStack.push(currentNavigation);
    currentNavigation = next;
  });
  model.navigateBack = (destination) => {
    let previous = backStack.pop();
    if (destination) while (previous && previous.screen !== destination) previous = backStack.pop();
    previous ??= {
      ...currentNavigation,
      screen: destination ?? 'home',
      lobby: 0,
      drawResult: undefined,
      acquired: undefined,
    };
    // Restore local canvas state without opening service connections.
    model.screen = previous.screen;
    model.currentLobby = previous.lobby;
    model.viewed = previous.viewed;
    model.returnScreen = previous.returnScreen;
    model.drawResult = previous.drawResult;
    model.acquired = previous.acquired;
    currentNavigation = model.navigation;
    model.changed();
    return true;
  };
  return { model, store };
}
