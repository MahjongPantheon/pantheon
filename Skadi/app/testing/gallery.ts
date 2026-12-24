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
  previewGroups,
  previewScreens,
  previewDeclarationActions,
  type PreviewScreen,
} from './screenPreviewCatalog';
import { portraitFraming } from '../gui/overlay/characters/portraitFraming';
import './screenPreview.css';
const storageKey = 'skadi.screenPreview';
const portraits = [...Object.keys(portraitFraming).flatMap((id) => [id, `${id}_bond`]), 'charbot'];
const declarations = previewDeclarationActions;
const knownScreen = (value: string | null): value is PreviewScreen =>
  previewScreens.some((screen) => screen.id === value);
export function mountScreenPreview(root: HTMLElement) {
  const query = new URLSearchParams(location.search);
  document.getElementById('skadi-bootstrap')?.remove();
  document.getElementById('skadi-bootstrap-style')?.remove();
  let saved: Record<string, string> = {};
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {};
  } catch {
    /* Optional local preferences. */
  }
  root.replaceChildren();
  root.className = 'screenPreview';
  const toolbar = document.createElement('header');
  toolbar.className = 'screenPreview-toolbar';
  const heading = document.createElement('strong');
  heading.textContent = 'Skadi screen gallery';
  const note = document.createElement('span');
  note.className = 'screenPreview-note';
  note.textContent = `Development only · ${previewScreens.length} previews · local sample data`;
  const row = document.createElement('div');
  row.className = 'screenPreview-controls';
  function button(caption: string, action: () => void) {
    const control = document.createElement('button');
    control.textContent = caption;
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }
  function select(label: string) {
    const wrapper = document.createElement('label');
    wrapper.append(label + ' ');
    const control = document.createElement('select');
    control.setAttribute('aria-label', label);
    wrapper.append(control);
    return { wrapper, control };
  }
  const screens = select('Screen');
  for (const [label, entries] of previewGroups) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const [id, title] of entries) group.append(new Option(title, id));
    screens.control.append(group);
  }
  const initial = query.get('screen') ?? saved.screen;
  screens.control.value = knownScreen(initial) ? initial : 'home';
  const character = select('Portrait');
  for (const id of portraits)
    character.control.add(
      new Option(id === 'charbot' ? 'Eidolon' : id.replace('_bond', ' · bond'), id)
    );
  character.control.value =
    portraits.find((id) => id === (query.get('portrait') ?? saved.portrait)) ?? 'female7';
  const action = select('Declaration');
  for (const id of declarations) action.control.add(new Option(id, id));
  action.control.value =
    declarations.find((id) => id === (query.get('action') ?? saved.action)) ?? 'ron';
  const loop = document.createElement('input');
  loop.type = 'checkbox';
  const loopLabel = document.createElement('label');
  loopLabel.append(loop, ' Loop every 8 seconds');
  const frame = document.createElement('iframe');
  frame.title = 'Skadi screen preview';
  frame.className = 'screenPreview-frame';
  // Keep the gallery open even if a production link inside a fixture is clicked.
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-forms');
  const stage = document.createElement('main');
  stage.className = 'screenPreview-stage';
  stage.append(frame);
  const status = document.createElement('output');
  status.setAttribute('aria-live', 'polite');
  const standalone = document.createElement('a');
  standalone.textContent = 'Open screen alone';
  standalone.target = '_blank';
  standalone.rel = 'noopener';
  let timer: ReturnType<typeof setTimeout> | undefined;
  function scheduleLoop() {
    clearTimeout(timer);
    if (loop.checked) timer = setTimeout(show, 8000);
  }
  function show() {
    clearTimeout(timer);
    const parameters = new URLSearchParams({
      embedded: '1',
      screen: screens.control.value,
      portrait: character.control.value,
      action: action.control.value,
    });
    const url = '/screen-preview?' + parameters.toString();
    status.textContent = 'Loading preview…';
    action.wrapper.hidden = screens.control.value !== 'game-declarations';
    frame.contentWindow!.location.replace(url);
    standalone.href = url;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          screen: screens.control.value,
          portrait: character.control.value,
          action: action.control.value,
        })
      );
    } catch {
      /* Optional local preferences. */
    }
  }
  function step(direction: number) {
    screens.control.selectedIndex =
      (screens.control.selectedIndex + direction + previewScreens.length) % previewScreens.length;
    show();
  }
  row.append(
    button('Previous', () => step(-1)),
    screens.wrapper,
    button('Next', () => step(1)),
    character.wrapper,
    action.wrapper,
    button('Replay animation', show),
    loopLabel,
    button('Fullscreen', () => {
      void stage.requestFullscreen();
    }),
    standalone
  );
  toolbar.append(heading, note, row, status);
  root.append(toolbar, stage);
  screens.control.addEventListener('change', show);
  character.control.addEventListener('change', show);
  action.control.addEventListener('change', show);
  loop.addEventListener('change', scheduleLoop);
  const message = (event: MessageEvent) => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.type === 'skadi-preview-ready' && event.data.screen === screens.control.value) {
      status.textContent =
        'Ready · local sample data; account pages and live games are disconnected';
      scheduleLoop();
    } else if (
      event.data?.type === 'skadi-preview-error' &&
      event.data.screen === screens.control.value
    )
      status.textContent = event.data.message;
    else if (event.data?.type === 'skadi-preview-navigate' && knownScreen(event.data.screen)) {
      screens.control.value = event.data.screen;
      show();
    }
  };
  window.addEventListener('message', message);
  window.addEventListener(
    'pagehide',
    () => {
      clearTimeout(timer);
      window.removeEventListener('message', message);
    },
    { once: true }
  );
  show();
}
