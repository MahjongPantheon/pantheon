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
import type { Client } from '../../pkg/skadi_rust';
import { ClientStore } from '../backend/store';
import { portraitFraming } from '../gui/overlay/characters/portraitFraming';
import { declarationSettings } from '../gui/overlay/characters/declarationSettings';
import type { CharacterType } from '../gui/overlay/characters/CharacterType';
import { tableData } from '../../web/bridge';
const actors = ['self', 'shimocha', 'toimen', 'kamicha'];
const titles = ['You (bottom)', 'Right player', 'Opposite player', 'Left player'];
const portraits = [...Object.keys(portraitFraming).flatMap((id) => [id, `${id}_bond`]), 'charbot'];
const defaults = ['female1', 'female7', 'female14_bond', 'male1'];
const actions = ['riichi', 'ron', 'tsumo', 'pon', 'chi', 'kan', 'draw'];
const storageKey = 'skadi.declarationPreview.portraits';
/** Review native cutouts and calibrated audio without a game connection or table input. */
export function mountDeclarationPreview(
  root: HTMLElement,
  client: Client,
  canvas: HTMLCanvasElement
) {
  let saved: Record<string, unknown> = {};
  let savedAudio: Record<string, unknown> = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {};
  } catch {
    /* Optional artwork preferences. */
  }
  try {
    savedAudio = JSON.parse(localStorage.getItem('skadi.audio') ?? '{}') ?? {};
  } catch {
    /* Use the normal volume defaults when saved audio settings are unavailable. */
  }
  const initialPortraits = actors.map(
    (actor, side) => portraits.find((id) => id === saved[actor]) ?? defaults[side]
  );
  const game = document.createElement('div');
  game.className = 'gameScreen';
  game.append(root.querySelector('.gameTable')!);
  root.classList.remove('gameScreen');
  const surface = document.createElement('div');
  surface.className = 'sceneHarness';
  surface.style.gridTemplateRows = 'auto minmax(0,1fr)';
  const toolbar = document.createElement('div');
  toolbar.style.cssText = 'padding:8px;display:grid;gap:8px';
  const heading = document.createElement('div');
  heading.textContent =
    'Declaration preview · development only · game logic and table input disabled';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px';
  const audioControls = document.createElement('div');
  audioControls.style.cssText = 'display:flex;align-items:center;gap:24px;flex-wrap:wrap';
  const music = document.createElement('input');
  music.type = 'checkbox';
  const musicLabel = document.createElement('label');
  musicLabel.append(music, 'Background music');
  audioControls.append(musicLabel);
  function volumeControl(label: string, key: string, muted: boolean) {
    const control = document.createElement('input');
    control.type = 'range';
    control.min = '0';
    control.max = '100';
    control.step = '1';
    control.setAttribute('aria-label', label);
    const level = savedAudio[key];
    control.value = String(
      muted
        ? 0
        : Math.round(
            (typeof level === 'number' && Number.isFinite(level)
              ? Math.min(1, Math.max(0, level))
              : 1) * 100
          )
    );
    const wrapper = document.createElement('label');
    wrapper.style.cssText = 'display:flex;align-items:center;gap:8px';
    wrapper.append(label, control);
    audioControls.append(wrapper);
    return control;
  }
  const voicesVolume = volumeControl('Speech volume', 'voicesVolume', savedAudio.voices === false);
  const musicVolume = volumeControl('Music volume', 'musicVolume', false);
  toolbar.append(heading, audioControls, controls);
  surface.append(toolbar, game);
  root.replaceChildren(surface);
  canvas.style.pointerEvents = 'none';
  canvas.tabIndex = -1;
  const store = new ClientStore();
  const initial = store.redux.getState();
  const players = [1, 2, 3, 4];
  store.dispatch({
    type: 'REPLAY_STATE',
    payload: {
      ...initial,
      currentMatchId: 'declaration-preview',
      playersDataCache: Object.fromEntries(
        players.map((id, side) => [
          id,
          {
            ...PersonEx.initialize({ id, title: titles[side] }),
            characterId: initialPortraits[side],
          },
        ])
      ),
      currentGame: {
        ...initial.currentGame,
        scores: Object.fromEntries(players.map((id) => [id, 25000])),
      },
      currentRound: {
        ...initial.currentRound,
        tableState: { ...initial.currentRound.tableState, players },
        hand: [80, 4, 108, 40, 8, 112, 72, 12, 124, 44, 76, 16, 48, 0],
        handsLengths: [14, 13, 13, 13],
        doraIndicators: [100],
        tilesRemaining: 69,
        canDiscard: false,
      },
    },
  });
  let disposed = false;
  const seats = actors.map((actor, side) => {
    const group = document.createElement('fieldset');
    group.style.cssText = 'min-width:0;margin:0;padding:6px;display:grid;gap:4px';
    const legend = document.createElement('legend');
    legend.textContent = titles[side];
    const portrait = document.createElement('select');
    portrait.setAttribute('aria-label', `${titles[side]} portrait`);
    portrait.style.width = '100%';
    for (const id of portraits)
      portrait.add(new Option(id === 'charbot' ? 'Eidolon' : `${id}.avif`, id));
    portrait.value = initialPortraits[side];
    const action = document.createElement('select');
    action.setAttribute('aria-label', `${titles[side]} declaration`);
    for (const id of actions) action.add(new Option(id, id));
    action.value = actions[side];
    const visible = document.createElement('input');
    visible.type = 'checkbox';
    visible.checked = true;
    visible.setAttribute('aria-label', `Show ${titles[side]}`);
    const label = document.createElement('label');
    label.append(visible, 'Show popup');
    const status = document.createElement('output');
    status.setAttribute('aria-live', 'polite');
    status.textContent = 'Loading…';
    const play = document.createElement('button');
    play.type = 'button';
    play.textContent = 'Play speech';
    play.setAttribute('aria-label', `Play ${titles[side]} speech`);
    play.disabled = true;
    play.addEventListener('click', () => {
      client.unlock();
      client.preview_declaration_sound(portrait.value, action.value);
    });
    group.append(legend, portrait, action, label, play, status);
    controls.append(group);
    return { actor, portrait, action, visible, play, status };
  });
  function preview() {
    client.preview_declarations(
      JSON.stringify({
        actors: seats.map((seat) => ({
          character: seat.portrait.value,
          action: seat.action.value,
          visible: seat.visible.checked,
        })),
        settings: declarationSettings,
        audio: {
          music: music.checked,
          musicVolume: Number(musicVolume.value) / 100,
          voicesVolume: Number(voicesVolume.value) / 100,
        },
      })
    );
  }
  function update() {
    for (const [side, seat] of seats.entries()) {
      store.dispatch({
        type: 'UPDATE_PLAYER_CACHE',
        payload: {
          ...PersonEx.initialize({ id: players[side], title: titles[side] }),
          characterId: seat.portrait.value as CharacterType,
        },
      });
      seat.status.textContent = 'Loading…';
      seat.play.disabled = true;
    }
    client.update(
      JSON.stringify({
        ...tableData(store.redux.getState()),
        deterministicBacks: true,
        zen: false,
        audioEnabled: true,
        settingsAvailable: false,
        back: 'cedar',
        surface: '1',
      }),
      performance.now()
    );
    preview();
  }
  music.addEventListener('change', () => {
    client.unlock();
    preview();
  });
  musicVolume.addEventListener('input', preview);
  voicesVolume.addEventListener('input', preview);
  for (const seat of seats) {
    seat.portrait.addEventListener('change', () => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify(
            Object.fromEntries(seats.map((entry) => [entry.actor, entry.portrait.value]))
          )
        );
      } catch {
        /* Continue when storage is full or unavailable. */
      }
      update();
    });
    seat.action.addEventListener('change', update);
    seat.visible.addEventListener('change', update);
  }
  function ready() {
    if (disposed) return;
    const info = JSON.parse(client.declaration_info());
    seats.forEach((seat, side) => {
      const loaded =
        (!seat.visible.checked || info[side]?.character === seat.portrait.value) &&
        client.assets_ready() &&
        client.audio_ready();
      seat.play.disabled =
        !loaded || seat.action.value === 'draw' || Number(voicesVolume.value) === 0;
      seat.play.title = seat.action.value === 'draw' ? 'No speech recording for draw.' : '';
      if (loaded) seat.status.textContent = 'Ready';
    });
    requestAnimationFrame(ready);
  }
  Object.assign(window, {
    __skadiDeclarationPreview: {
      state: () => store.redux.getState(),
      announcements: () => JSON.parse(client.scene_inspect()).announcements,
    },
  });
  document.addEventListener('visibilitychange', () => {
    if (!disposed && !document.hidden) preview();
  });
  window.addEventListener(
    'pagehide',
    () => {
      disposed = true;
    },
    { once: true }
  );
  update();
  requestAnimationFrame(ready);
}
