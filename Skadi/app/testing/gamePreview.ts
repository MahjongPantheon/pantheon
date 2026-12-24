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

import { PersonEx } from 'tsclients/proto/atoms.pb';
import type { MenuModel } from '../gui/application/MenuModel';
import { fixturePlayer, fixturePlayers } from './sceneFixtures';
import { availableStickers } from '../../../Common/stickers';
import { previewDeclarationActions } from './screenPreviewCatalog';
import { currentScene } from './sceneInspection';

/** Deterministic server fixtures rendered through the ordinary native game path. */
export async function prepareGamePreview(
  model: MenuModel,
  screen: string,
  portrait: string,
  action: string
) {
  const bridge = (window as any).__skadiSceneTest,
    store = model.store;
  for (const id of fixturePlayers) {
    // Let the two practice opponents use the same names and portraits as in a real challenge.
    if (screen === 'game-challenge' && (id === -2 || id === -3)) continue;
    store.dispatch({
      type: 'UPDATE_PLAYER_CACHE',
      payload: {
        ...PersonEx.initialize({
          id,
          title:
            id === fixturePlayer ? 'Preview player' : `Player ${fixturePlayers.indexOf(id) + 1}`,
        }),
        characterId: portrait,
      },
    });
  }
  const base = portrait.replace(/_bond$/, '');
  const access = { characterId: base, bondUnlocked: portrait.endsWith('_bond') };
  const state = store.redux.getState();
  store.dispatch({
    type: 'REPLAY_STATE',
    payload: {
      ...state,
      stickerAccess: access,
      connection: { connected: true, rttMs: 80, measuredAt: Date.now() },
    },
  });
  await bridge.whenIdle();
  if (screen === 'game-late') await bridge.load('late-round');
  switch (screen) {
    case 'game-table':
    case 'game-late':
      break;
    case 'game-greeting':
      bridge.previewGreeting();
      break;
    case 'game-waiting':
      bridge.previewGreeting(true);
      currentScene()!.client.preview_activate('ready');
      break;
    case 'game-deal':
      await bridge.previewDeal(0);
      break;
    case 'game-challenge': {
      const current = store.redux.getState();
      store.dispatch({
        type: 'REPLAY_STATE',
        payload: {
          ...current,
          characterChallenge: { id: 'preview-challenge', characterId: base, targetPlayer: -1 },
        },
      });
      break;
    }
    case 'game-actions':
      bridge.offerMelds(true);
      break;
    case 'game-riichi':
      bridge.takeTile(0, 69, 0, { canRiichi: true });
      store.dispatch({ type: 'TOGGLE_RIICHI' });
      break;
    case 'game-furiten':
      bridge.previewWaits();
      bridge.previewFuriten(true);
      break;
    case 'game-declarations':
      await bridge.watchAnnouncements();
      store.dispatch({
        type: 'UPDATE_ACTING_PLAYERS',
        payload: {
          actingPlayer: ['self', 'shimocha', 'toimen', 'kamicha'],
          actingPlayerAction: Array.from(
            { length: 4 },
            () => previewDeclarationActions.find((value) => value === action) ?? 'ron'
          ),
        },
      });
      break;
    case 'game-stickers': {
      currentScene()!.client.preview_activate('stickers');
      const sticker = availableStickers(access)[0];
      if (sticker)
        store.dispatch({
          type: 'INGRESS_PLAYER_STICKER',
          payload: {
            matchId: state.currentMatchId!,
            sticker: {
              id: 'preview-initial-sticker',
              player: fixturePlayer,
              stickerId: sticker.id,
            },
          },
        });
      break;
    }
    case 'game-connection':
      bridge.setConnection(false);
      break;
    case 'game-latency':
      bridge.setConnection(true, 1400);
      break;
    case 'game-synchronizing':
      store.dispatch({
        type: 'SET_CONNECTION_STATUS',
        payload: { connected: true, resynchronizing: true },
      });
      break;
    case 'game-clock':
      bridge.previewTiming('decision');
      break;
    case 'game-automatic':
      store.dispatch({
        type: 'REPLAY_STATE',
        payload: { ...store.redux.getState(), forcedAutomaticPlay: true },
      });
      break;
    case 'game-settings':
      currentScene()!.client.preview_activate('settings');
      break;
    case 'game-ron':
      bridge.previewRoundResult('ron', false, true);
      break;
    case 'game-tsumo':
      bridge.previewRoundResult('tsumo', false, true);
      break;
    case 'game-multiple-ron':
      bridge.previewRoundResult('ron', 3, true);
      break;
    case 'game-draw':
      bridge.previewDrawWaits();
      break;
    case 'game-abort':
      bridge.previewRoundResult('abortiveDraw', false, true);
      break;
    case 'game-dead-wall':
      bridge.previewRoundResult('ron', false, true, [], false, {
        dora: [100, 104],
        ura: [108, 112],
      });
      break;
    case 'game-results':
      bridge.finishSession(true);
      break;
    case 'game-results-ai':
      bridge.finishSession(false);
      break;
    default:
      break;
  }
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}
