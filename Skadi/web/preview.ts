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

import { menuPreview } from '../app/testing/menuPreview';
import { previewScreens } from '../app/testing/screenPreviewCatalog';
import { currentScene } from '../app/testing/sceneInspection';
import { i18n } from '../app/i18n';
import type { MenuModel } from '../app/gui/application/MenuModel';
import {
  sceneFixture,
  sceneScenarios,
  type SceneScenario,
  roundResultFixture,
} from '../app/testing/sceneFixtures';

/** Use the ordinary route-status UI without opening a replay or spectator connection. */
export function statusFixture(name: string) {
  const messages: Record<string, string> = {
    'replay-loading': i18n._t('Loading replay…'),
    'replay-error': i18n._t('Unable to load replay. Check the URL and cross-origin access.'),
    'watch-connecting': i18n._t('Connecting to broadcast…'),
    'watch-waiting': i18n._t('Starting in %1:%2', ['00', '42']),
    'watch-ended': i18n._t('Game already ended'),
    'watch-interrupted': i18n._t('Game interrupted'),
    'watch-unavailable': i18n._t('Game unavailable'),
  };
  const status = messages[name];
  return status
    ? { status, watching: name.startsWith('watch-'), waiting: name === 'watch-waiting' }
    : undefined;
}

/** Open native tabs/modals after the initial menu packet has finished preparing. */
export async function prepareMenuPreview(model: MenuModel, name: string, portrait: string) {
  while (!currentScene()?.client.assets_ready())
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  const client = currentScene()!.client;
  if (name === 'settings') client.preview_activate('settings');
  if (name === 'outfit') client.preview_activate('portrait:' + portrait);
  if (name === 'achievements' || name === 'profile-history') {
    model.selectProfileTab(model.profileTab);
    client.preview_activate(model.profileTab);
  }
  // Error popups get their full lifetime after preparation, including cold artwork loads.
  if (name === 'profile-error')
    model.profileError = () => i18n._t('Unable to load gaming profile. Please try again.');
  if (name === 'login-error')
    model.error = () => i18n._t('Unable to log in. Please check your credentials.');
  if (name === 'menu-error')
    model.store.dispatch({ type: 'INGRESS_ENTER_LOBBY_FAILED', payload: undefined });
  model.changed();
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

export function fixture(name: string, portrait = 'female1') {
  const screen = previewScreens.find((x) => x.id === name)?.id ?? 'home';
  const { model, store } = menuPreview(screen, portrait);
  if (
    sceneScenarios.includes(name as SceneScenario) ||
    [
      'ron',
      'tsumo',
      'greeting',
      'cut-in',
      'actions',
      'riichi',
      'multi-ron',
      'stickers',
      'connection',
      'session',
      'draw',
      'abort',
      'deal',
    ].includes(name)
  ) {
    const data = sceneFixture(
      sceneScenarios.find((s) => s === name) ??
        (['actions', 'stickers', 'riichi'].includes(name) ? 'late-round' : 'initial-deal')
    );
    store.dispatch({ type: 'SET_CREDENTIALS', payload: { playerId: 101, authToken: '' } });
    store.dispatch({
      type: 'INGRESS_MATCH_READY',
      payload: { matchId: data.matchId, players: data.players, withAi: true },
    });
    if (name === 'greeting') data.greeting = { readyPlayers: [] };
    store.dispatch({ type: 'INGRESS_GAME_SNAPSHOT', payload: data });
    const state = store.redux.getState();
    const playersDataCache = {
      ...state.playersDataCache,
      101: { ...state.playersDataCache[101], id: 101, title: 'You', characterId: 'female5' },
    };
    const result =
      name === 'ron' ||
      name === 'tsumo' ||
      name === 'draw' ||
      name === 'abort' ||
      name === 'multi-ron'
        ? roundResultFixture(
            name === 'multi-ron' ? 'ron' : name === 'abort' ? 'abortiveDraw' : name,
            name === 'multi-ron'
          )
        : undefined;
    if (result) {
      result.revealedHands = {
        101: {
          hand: data.hand.slice(0, name === 'tsumo' || name === 'abort' ? 14 : 13),
          ...(name === 'tsumo'
            ? { drawnTile: data.drawnTile?.tile }
            : name === 'ron' || name === 'multi-ron'
              ? { winningTile: 20 }
              : {}),
        },
      };
      if (name === 'multi-ron')
        result.revealedHands[-2] = {
          hand: [1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49],
          winningTile: 20,
        };
    }
    const actions = {
      ...state.currentRound.actions,
      ...(name === 'actions'
        ? {
            canDoChi: [
              [4, 8],
              [8, 16],
            ],
            canDoPon: [[12, 13]],
            canDoRon: true,
          }
        : {}),
      ...(name === 'riichi' ? { canDoRiichi: { 4: [11], 12: [21] } } : {}),
    };
    store.dispatch({
      type: 'REPLAY_STATE',
      payload: {
        ...state,
        playersDataCache,
        ...(name === 'stickers'
          ? { stickerAccess: { characterId: 'female5', bondUnlocked: true } }
          : {}),
        ...(name === 'connection' ? { connection: { connected: false } } : {}),
        currentRound: {
          ...state.currentRound,
          canDiscard: name !== 'actions',
          actions,
          ...(name === 'actions' ? { lastDiscard: 14, lastDiscardFrom: -3 } : {}),
          ...(name === 'riichi'
            ? { riichiDeclaration: true, discardWaits: { 4: [{ tileType: 11, han: 2 }] } }
            : {}),
          ...(name === 'deal' ? { hand: [] } : {}),
        },
        currentGame: {
          ...state.currentGame,
          roundConfirmationScreen: result,
          ...(name === 'session'
            ? { sessionResult: { players: data.players, scores: data.scores, ratingChanges: [] } }
            : {}),
        },
      },
    });
    if (name === 'deal')
      setTimeout(
        () =>
          store.dispatch({
            type: 'REPLAY_STATE',
            payload: { ...store.redux.getState(), currentRound: state.currentRound },
          }),
        1500
      );
    if (name === 'cut-in')
      setTimeout(() => {
        const now = store.redux.getState();
        store.dispatch({
          type: 'REPLAY_STATE',
          payload: {
            ...now,
            currentGame: {
              ...now.currentGame,
              actingPlayer: ['self'],
              actingPlayerAction: ['ron'],
            },
          },
        });
      }, 1800);
  }
  return model;
}
