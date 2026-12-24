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

import { ClientStore } from '../backend/store';
import { WebSocketApi, TwirpApi } from '../backend/api';
import { MenuModel } from '../gui/application/MenuModel';
import { Storage } from '../../../Common/storage';
import { setCosmetics, type Cosmetics } from '../gui/settings/cosmetics';
import { currentScene, inspectHud, inspectTiles, pointForTile } from './sceneInspection';
import { sceneObservers } from './sceneObservers';

type Playback = {
  pauseRendering(paused: boolean, reconcile?: boolean): void;
  pauseAnimations(paused: boolean): void;
};

/** Real socket, middleware, Rust surface and controls; only player credentials are synthetic. */
export function mountMultiplayerHarness(root: HTMLElement): MenuModel {
  const params = new URLSearchParams(location.search);
  const player = Number(params.get('player')),
    lobby = Number(params.get('lobby'));
  const url = params.get('server');
  if (!url || !player || !params.has('lobby') || !Number.isInteger(lobby) || lobby < 0)
    throw new Error('Missing multiplayer test parameters');
  const fastPlayback = params.has('fastPlayback');
  const scene = currentScene()!;
  const playback = (scene.canvas as HTMLCanvasElement & { skadiPlayback: Playback }).skadiPlayback;
  const api = new WebSocketApi(url),
    twirp = new TwirpApi();
  const store = new ClientStore(api, twirp);
  const credentials = new Storage(),
    values = new Map<string, unknown>();
  credentials.setStrategy({
    get: (key) => values.get(key),
    clear: () => values.clear(),
    set: (key, _type, value) => {
      values.set(key, value);
    },
    delete: (key) => {
      values.delete(key);
    },
  });
  credentials.setPersonId(player);
  credentials.setAuthToken(`test-player-${player}`);
  const model = new MenuModel(store, twirp, credentials);
  model.currentLobby = lobby;
  model.screen = 'lobby';
  const observations = sceneObservers();
  let request: (EgressActionRequiringResponse & { requestId?: number }) | undefined;
  let waitingRequest: typeof request;
  let snapshot: ServerSideServerToClientPayloads['gameSnapshot'] | undefined;
  const events: Array<{ name: string; data: unknown }> = [];
  let ended = false;
  store.dispatch({
    type: 'SET_CREDENTIALS',
    payload: { playerId: player, authToken: `test-player-${player}` },
  });
  store.dispatch({ type: 'SETUP_LISTENERS' });
  for (const name of [
    'tileTaken',
    'tileDiscarded',
    'meldDeclared',
    'ankanDeclared',
    'shominkanDeclared',
    'endOfRoundConfirmation',
  ] as const)
    api.on(name, ({ action }: { action: EgressActionRequiringResponse }) => {
      events.push({ name, data: action });
      if (
        (action.type === 'egress_tileTaken' || action.type === 'meldDeclared') &&
        action.player !== player
      )
        return;
      if (
        action.type === 'egress_tileDiscarded' &&
        (action.player === player ||
          (!action.status.canRon &&
            !action.status.canKan &&
            !action.status.canPon &&
            !action.status.canChi))
      )
        return;
      waitingRequest = action;
    });
  api.on('gameSnapshot', (value) => {
    snapshot = value;
    // Fixture scenarios explicitly opt into play; production waits for the greeting button.
    if (value.greeting && !value.greeting.readyPlayers.includes(player)) api.readyToPlay();
    if (waitingRequest) {
      request = waitingRequest;
      waitingRequest = undefined;
    }
  });
  api.on('matchEnded', () => {
    ended = true;
  });
  api.on('finalDataReady', (data) => events.push({ name: 'finalDataReady', data }));
  api.on('lobbyEntered', (data) => events.push({ name: 'lobbyEntered', data }));
  const whenIdle = async () => {
    for (;;) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
      if (
        !scene.status().loading &&
        !scene.status().pending &&
        !scene.inspect().activity.presentation.busy
      )
        break;
    }
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  };
  const controls = () => scene.controls();
  const picker = () => controls().find((c) => c.name === 'sticker-picker-list');
  const bridge = {
    stickerPicker: () => {
      const viewport = picker();
      if (!viewport) return undefined;
      const ratio = scene.client.interface_canvas().width / 1280;
      const context = scene.client.interface_canvas().getContext('2d')!;
      const images = controls().filter(
        (c) =>
          c.name.startsWith('sticker-image-') &&
          c.naturalWidth &&
          c.rect[1] >= viewport.rect[1] - 0.1 &&
          c.rect[1] + c.rect[3] <= viewport.rect[1] + viewport.rect[3] + 0.1
      );
      return {
        scroll: Number(viewport.metadata?.scroll ?? 0),
        height: viewport.bounds.height,
        itemSize:
          (Number(viewport.metadata?.itemSize ?? 0) * scene.canvas.getBoundingClientRect().width) /
          1280,
        selected: false,
        bordered: false,
        fullRedraw: true,
        images: images.map((image) => {
          const [x, y, w, h] = image.rect.map((value) => Math.round(value * ratio));
          const pixels = context.getImageData(x, y, w, h).data,
            colors = new Set<number>();
          for (let i = 0; i < pixels.length; i += 4)
            colors.add(pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2]);
          return { name: image.name, colors: colors.size };
        }),
      };
    },
    stickers: () =>
      controls()
        .filter((c) => c.name.startsWith('player-sticker-') && c.visible)
        .map((c) => {
          const scale = scene.canvas.getBoundingClientRect().width / 1280;
          return {
            name: c.name,
            alpha: c.alpha,
            left: c.rect[0] * scale,
            top: c.rect[1] * scale,
            width: c.rect[2] * scale,
            shadow: Number(c.metadata?.shadowBlur ?? 0) * scale,
          };
        }),
    customize: (value: Partial<Cosmetics>) => setCosmetics(value),
    cosmetics: () => ({
      back: scene.state().back,
      sticks: scene.inspect().riichiSticks.map((stick: any) => stick.cosmetic),
      effects: scene
        .inspect()
        .activeEffects.map((effect: { cosmeticEffect: string }) => effect.cosmeticEffect),
    }),
    activity: () => ({ generation: scene.inspect().generation, ...scene.inspect().activity }),
    watchDraws: observations.watchDraws,
    drawEvents: observations.drawEvents,
    state: () => ({
      state: store.redux.getState(),
      request,
      snapshot,
      ended,
      events: events.slice(-80),
    }),
    join: () => store.dispatch({ type: 'EGRESS_REQUEST_MATCHMAKING', payload: { lobby } }),
    pauseRendering: (paused: boolean) => playback.pauseRendering(paused, fastPlayback),
    pauseAnimations: playback.pauseAnimations,
    whenIdle,
    async inspect() {
      await whenIdle();
      return inspectTiles(scene);
    },
    async point(query: { tileId: number; seat: number; zone: string }) {
      await whenIdle();
      return pointForTile(scene, query);
    },
    hud: () => inspectHud(scene),
    play(reaction: PlayerIngressReaction) {
      // The driver can await another player's presentation while this socket
      // advances to results. A late meld/pass response must not consume the
      // newer confirmation request (or confirm a subsequent playing turn).
      if ((reaction.type === 'confirm') !== (request?.type === 'egress_endOfRoundConfirmation'))
        return;
      request = undefined;
      switch (reaction.type) {
        case 'discardTile':
          if (!!reaction.riichi !== !!store.redux.getState().currentRound.riichiDeclaration)
            store.dispatch({ type: 'TOGGLE_RIICHI' });
          store.dispatch({ type: 'EGRESS_DISCARD_TILE', payload: { tile: reaction.tile } });
          break;
        case 'pass':
          store.dispatch({ type: 'EGRESS_PASS' });
          break;
        case 'confirm':
          store.dispatch({ type: 'EGRESS_CONFIRM' });
          break;
        case 'declareRon':
          store.dispatch({ type: 'EGRESS_DECLARE_RON' });
          break;
        case 'declareTsumo':
          store.dispatch({ type: 'EGRESS_DECLARE_TSUMO' });
          break;
        case 'declareKyushukyuhai':
          store.dispatch({ type: 'EGRESS_DECLARE_ABORT' });
          break;
        case 'declareMeld': {
          const meld = reaction.meld;
          switch (meld.type) {
            case 'chi':
              store.dispatch({ type: 'EGRESS_DECLARE_CHI', payload: { meld } });
              break;
            case 'pon':
              store.dispatch({ type: 'EGRESS_DECLARE_PON', payload: { meld } });
              break;
            case 'ankan':
              store.dispatch({ type: 'EGRESS_DECLARE_ANKAN', payload: { meld } });
              break;
            case 'daiminkan':
              store.dispatch({ type: 'EGRESS_DECLARE_DAIMINKAN', payload: { meld } });
              break;
            case 'shominkan':
              store.dispatch({ type: 'EGRESS_DECLARE_SHOMINKAN', payload: { meld } });
              break;
          }
          break;
        }
      }
    },
  };
  Object.assign(window, { __skadiMultiplayer: bridge });
  const screen = document.createElement('div');
  screen.className = 'gameScreen';
  screen.append(root.querySelector('.gameTable')!);
  root.classList.remove('gameScreen');
  const surface = document.createElement('div');
  surface.className = 'sceneHarness';
  const toolbar = document.createElement('p'),
    title = document.createElement('span');
  title.textContent = 'Multiplayer player ' + player + ' ';
  const join = document.createElement('button');
  join.textContent = 'Join match';
  join.addEventListener('click', bridge.join);
  toolbar.append(title, join);
  surface.append(toolbar, screen);
  root.replaceChildren(surface);
  store.redux.subscribe(() => {
    const playing = !!store.redux.getState().currentMatchId;
    scene.canvas.hidden = !playing;
    join.hidden = playing;
  });
  api.enterLobby(lobby);
  api.connect();
  scene.canvas.hidden = true;
  document.getElementById('skadi-bootstrap')?.remove();
  document.getElementById('skadi-bootstrap-style')?.remove();
  return model;
}
