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

import { stickerCatalog } from '../../Common/stickers';
import { declarationSettings as declarations } from '../app/gui/overlay/characters/declarationSettings';
import { glyphs as font } from '../assets/table-font/glyphs.json';
import '../app/styles.css';
import '../app/pwa';
import init, { Client } from '../pkg/skadi_rust';
import { i18n, nativeText } from '../app/i18n';
import { yakuName } from '../app/gui/overlay/components/roundYaku';
import { characterFraming } from '../app/gui/overlay/characters/portraitFraming';
import type { CharacterType } from '../app/gui/overlay/characters/CharacterType';
import { Bridge } from './bridge';
import { Preparation } from './preparation';
import { canvasControls, applicationInspection } from './inspection';
import { cacheStartupResources } from '../app/gui/helpers/startupResourceCache';
import { storage } from '../app/storage';
import { spectatorMatchPattern } from '../../Common/spectator';
import { needsLandscapeOrientation } from '../app/platform';

const assets = import.meta.glob<string>('../assets/**/*.{avif,svg,mp3,png,woff2,glb}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const urls = Object.fromEntries(
  Object.entries(assets).map(([key, value]) => [key.slice('../assets/'.length), value])
);
const frames = Object.fromEntries(
  Object.keys(urls)
    .filter((key) => /^characters\/(male\d+|female\d+|charbot)(_bond)?\.avif$/.test(key))
    .map((key) => key.slice(11, -5) as CharacterType)
    .map((id) => [id, characterFraming(id)])
);
const bootstrap = document.getElementById('skadi-bootstrap')!;
async function mount() {
  const query = new URLSearchParams(location.search);
  if (
    location.pathname.startsWith('/watch/') &&
    spectatorMatchPattern.test(location.pathname.slice('/watch/'.length)) &&
    (!storage.getPersonId() || !storage.getAuthToken())
  ) {
    location.assign(
      '/?watch=' +
        location.pathname.slice('/watch/'.length) +
        '&lobby=' +
        (Number(query.get('lobby')) || 0)
    );
    return;
  }
  if (import.meta.env.MODE === 'development' && location.pathname === '/screen-preview') {
    if (!query.has('embedded')) {
      const { mountScreenPreview } = await import('../app/testing/gallery');
      mountScreenPreview(document.getElementById('skadi-root')!);
      return;
    }
    if (query.get('screen') === 'html-loading') {
      document.getElementById('skadi-root')!.dataset.previewReady = 'true';
      document.getElementById('skadi-root')!.dataset.previewScreen = 'html-loading';
      parent.postMessage({ type: 'skadi-preview-ready', screen: 'html-loading' }, location.origin);
      return;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'applicationCanvas';
  // Readers can observe the canvas while Wasm initializes. It has no painted
  // controls yet; the live inspection callback replaces this after startup.
  if (import.meta.env.MODE === 'development') Object.assign(canvas, { skadiControls: () => [] });
  canvas.tabIndex = 0;
  document.querySelector('.gameTable')!.append(canvas);
  document.querySelector<HTMLElement>('.gameTable')!.dataset.testid = 'game-table';
  if (import.meta.env.MODE === 'development' && location.pathname === '/__scene-tests__') {
    const root = document.getElementById('skadi-root')!;
    const screen = document.createElement('div');
    screen.className = 'gameScreen';
    screen.append(root.querySelector('.gameTable')!);
    root.classList.remove('gameScreen');
    const harness = document.createElement('div');
    harness.className = 'sceneHarness';
    const toolbar = document.createElement('p');
    const label = document.createElement('label');
    label.textContent = 'Scene scenario ';
    const select = document.createElement('select');
    const { sceneScenarios } = await import('../app/testing/sceneFixtures');
    for (const id of sceneScenarios) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = id;
      select.append(option);
    }
    select.addEventListener('change', () => {
      void (window as any).__skadiSceneTest.load(select.value);
    });
    label.append(select);
    toolbar.append(label);
    const fast = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) (window as any).__skadiSceneTest.enableBotReplies();
    });
    fast.append(checkbox, 'Simulate fast bot turns');
    toolbar.append(fast);
    root.replaceChildren(harness);
    const practice = document.createElement('button');
    practice.id = 'scene-practice';
    practice.textContent = 'Play with AI';
    practice.hidden = true;
    practice.addEventListener('click', () => {
      void (window as any).__skadiSceneTest.load('initial-deal');
    });
    harness.append(toolbar, practice, screen);
  }
  await init();
  await document.fonts.load('24px "Alice Regular"').catch(() => undefined);
  let numbers = new Intl.NumberFormat(i18n.locale, { maximumFractionDigits: 0 });
  const client = new Client(
    canvas,
    JSON.stringify({
      urls,
      frames,
      font,
      declarations,
      stickerCatalog,
      inspect: import.meta.env.MODE === 'development',
    }),
    (text: string, args: string[] = []) =>
      text.startsWith('score:')
        ? numbers.format(Number(text.slice(6)))
        : text.startsWith('yaku:')
          ? yakuName(text.slice(5))
          : nativeText(text, args)
  );
  let renderPaused = false,
    animationOffset = 0,
    frozen: number | undefined;
  const animationNow = () => frozen ?? performance.now() + animationOffset;
  const preparation = await Preparation.create();
  if (preparation) client.set_preparation(preparation.request);
  const bridge = new Bridge((state) => client.update(state, animationNow()));
  if (import.meta.env.MODE === 'development')
    Object.assign(canvas, {
      skadiPlayback: {
        pauseRendering: (paused: boolean, reconcile = false) => {
          renderPaused = paused;
          if (reconcile) client.visibility(paused);
        },
        pauseAnimations: (paused: boolean) => {
          if (paused && frozen === undefined) frozen = animationNow();
          else if (!paused && frozen !== undefined) {
            animationOffset = frozen - performance.now();
            frozen = undefined;
          }
        },
      },
    });
  let stopped = false;
  let orientationHost: HTMLDivElement | undefined;
  const activeCanvas = () => canvas;
  bridge.attachNativeNavigation({
    read: () => client.navigation_state(),
    apply: (modal) => client.preview_activate(modal || 'close'),
  });
  const resize = () => {
    if (stopped) return;
    client.resize(
      Math.round(canvas.parentElement!.getBoundingClientRect().width * devicePixelRatio),
      Math.round(canvas.parentElement!.getBoundingClientRect().height * devicePixelRatio),
      needsLandscapeOrientation(),
      matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('resize', resize);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', resize);
  resize();
  let first = true,
    cacheStartup = isSecureContext && 'caches' in globalThis,
    lost = false;
  const probe =
    import.meta.env.MODE === 'development' ? await import('../app/testing/engineStore') : undefined;
  let previewLoading = false;
  Object.assign(canvas, { skadiRipples: () => JSON.parse(client.ripple_state(animationNow())) });
  const frame = () => {
    // Ingress, manual frames and playback share the same monotonic clock.
    const time = animationNow();
    if (stopped) return;
    if (lost || renderPaused) {
      requestAnimationFrame(frame);
      return;
    }
    probe?.beforeRustFrame();
    const commands = client.frame(time, Date.now());
    probe?.afterRustFrame();
    const portrait = needsLandscapeOrientation();
    if (portrait && !orientationHost) {
      const screen = canvas.closest('.gameScreen')!;
      orientationHost = document.createElement('div');
      orientationHost.className = 'menuCanvas';
      Object.assign(orientationHost.style, {
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%,-50%)',
      });
      screen.append(orientationHost);
      // Preserve the actual WebGL surface and context while moving it out of
      // the hidden gameplay viewport. Rust draws the orientation UI on it.
      orientationHost.append(canvas);
    } else if (!portrait && orientationHost) {
      document.querySelector('.gameTable')!.append(canvas);
      orientationHost.remove();
      orientationHost = undefined;
    }
    bridge.syncNavigation();
    if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
    bridge.obscure(client.obscured());
    if (
      import.meta.env.MODE === 'development' &&
      location.pathname === '/screen-preview' &&
      query.has('embedded') &&
      client.assets_ready() &&
      bridge.prepared
    ) {
      const root = document.getElementById('skadi-root')!;
      if (
        !previewLoading &&
        ['canvas-loading', 'replay-loading'].includes(query.get('screen') ?? '')
      ) {
        previewLoading = true;
        client.loading_progress(Number(query.get('loading-progress') ?? 20), 100);
        client.loading_display(time);
      }
      if (root.dataset.previewReady !== 'true') {
        root.dataset.previewReady = 'true';
        root.dataset.previewScreen = query.get('screen') ?? 'home';
        parent.postMessage(
          { type: 'skadi-preview-ready', screen: root.dataset.previewScreen },
          location.origin
        );
      }
    }
    canvas.style.cursor = client.interactive() ? 'pointer' : 'default';
    // Activation can happen during the first round of image requests. Cache
    // all completed lazy resources even if a worker now controls this document.
    if (cacheStartup && client.assets_ready()) {
      cacheStartup = false;
      void cacheStartupResources(client.startup_resources());
    }
    if (first && client.painted()) {
      first = false;

      bootstrap.remove();
      document.getElementById('skadi-bootstrap-style')?.remove();
    }
    requestAnimationFrame(frame);
  };
  const pointer = (kind: string, event: PointerEvent) => {
    if (stopped || bridge.nativeModalOpen) return;
    const target = event.currentTarget as HTMLCanvasElement;
    const rect = target.getBoundingClientRect();
    if (kind === 'down') {
      target.focus();
      target.setPointerCapture(event.pointerId);
      client.unlock();
    }
    client.pointer(
      kind,
      ((event.clientX - rect.left) * 1280) / rect.width,
      ((event.clientY - rect.top) * 768) / rect.height,
      event.button,
      event.pointerType === 'touch',
      animationNow()
    );
    const commands = client.take_commands();
    if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
  };
  function bindInput(target: HTMLCanvasElement) {
    for (const kind of ['down', 'move', 'up', 'cancel', 'leave'])
      target.addEventListener('pointer' + kind, (event) => pointer(kind, event as PointerEvent));
    target.addEventListener('contextmenu', (event) => event.preventDefault());
    target.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        client.scroll(event.deltaX || event.deltaY);
      },
      { passive: false }
    );
    target.addEventListener('dblclick', (event) => {
      if (event.button !== 0) return;
      client.double_click();
      const commands = client.take_commands();
      if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
    });
  }
  bindInput(canvas);
  window.addEventListener('blur', () => {
    if (!stopped) client.pointer('cancel', 0, 0, 0, false, performance.now());
  });
  window.addEventListener('keydown', (event) => {
    if (stopped || bridge.nativeModalOpen) return;
    if (event.isComposing || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() === 'a') {
        client.select_all();
        event.preventDefault();
      } else if (
        ['z', 'y'].includes(event.key.toLowerCase()) &&
        client.edit_history(event.key.toLowerCase() === 'y' || event.shiftKey)
      ) {
        event.preventDefault();
        const commands = client.take_commands();
        if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
      } else if (['Home', 'End'].includes(event.key) && client.key(event.key, event.shiftKey))
        event.preventDefault();
      return;
    }
    client.unlock();
    if (client.key(event.key, event.shiftKey)) event.preventDefault();
    const commands = client.take_commands();
    if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
  });
  document.addEventListener('copy', (event) => {
    if (stopped || bridge.nativeModalOpen) return;
    const text = client.selection_text();
    if (text) {
      event.clipboardData?.setData('text/plain', text);
      event.preventDefault();
    }
  });
  document.addEventListener('cut', (event) => {
    if (stopped || bridge.nativeModalOpen) return;
    const text = client.selection_text();
    if (!text) return;
    event.clipboardData?.setData('text/plain', text);
    event.preventDefault();
    client.cut_selection();
    const commands = client.take_commands();
    if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
  });
  window.addEventListener('keyup', (event) => {
    if (stopped || bridge.nativeModalOpen) return;
    if (client.key_up(event.key)) event.preventDefault();
    const commands = client.take_commands();
    if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
  });
  document.addEventListener('compositionend', (event) => {
    if (!stopped && !bridge.nativeModalOpen) client.paste(event.data);
  });
  document.addEventListener(
    'paste',
    (event) =>
      !stopped &&
      !bridge.nativeModalOpen &&
      client.paste(event.clipboardData?.getData('text/plain') ?? '')
  );
  let inactive = false;
  const resume = () => {
    if (stopped) return;
    renderPaused = false;
    if (inactive && !document.hidden) {
      // Reconcile locally before another frame or the click that focused us.
      // A visible, connected window does not need a server recovery round trip.
      client.resume_presentation(animationNow());
      inactive = false;
    }
    bridge.refresh();
  };
  window.addEventListener('blur', () => {
    inactive = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (stopped) return;
    client.visibility(document.hidden);
    if (document.hidden) inactive = true;
    else resume();
  });
  window.addEventListener('focus', resume);
  window.addEventListener('pageshow', bridge.refresh);
  matchMedia('(pointer: coarse)').addEventListener('change', bridge.refresh);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (stopped) return;
    client.restore();
    lost = false;
  });
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    stopped = true;
    observer.disconnect();
    bridge.dispose();
    preparation?.dispose();
    client.free();
  });
  i18n.subscribe(() => {
    if (stopped) return;
    numbers = new Intl.NumberFormat(i18n.locale, { maximumFractionDigits: 0 });
    client.language(i18n.language);
    document.documentElement.lang = i18n.locale;
  });
  document.documentElement.lang = i18n.locale;
  document.title = 'Little Sparrow';
  if (import.meta.env.MODE === 'development')
    Object.assign(canvas, {
      skadiControls: () => canvasControls(client, canvas),
      skadiStatus: () => JSON.parse(client.status()),
      skadiScene: () => JSON.parse(client.scene_inspect()),
      skadiTileFace: (id: number) => ({
        image: client.result_face_image(id),
        rect: Array.from(client.result_face_rect(id, true)),
      }),
      skadiState: () => JSON.parse(client.scene_state()),
      skadiApply: (state: object) => client.update(JSON.stringify(state), performance.now()),
    });
  if (import.meta.env.MODE === 'development') {
    Object.assign(window, {
      __skadiUi: applicationInspection(client, activeCanvas, bridge, () => {
        resize();
        const commands = client.frame(animationNow(), Date.now());
        if (commands) for (const command of JSON.parse(commands)) bridge.command(command);
        bridge.syncNavigation();
      }),
    });
    const { attachScene } = await import('../app/testing/sceneInspection');
    attachScene(client, canvas, () => canvasControls(client, canvas));
    (await import('../app/testing/replayInspection')).attachReplayInspection();
    if (query.has('profile')) (await import('../app/testing/sceneProfiler')).attachSceneProfiler();
  }
  if (import.meta.env.MODE === 'development' && location.pathname === '/declaration-preview') {
    // The preview owns its state; ordinary focus refreshes must not replace it.
    bridge.dispose();
    const { mountDeclarationPreview } = await import('../app/testing/declarationPreview');
    mountDeclarationPreview(document.getElementById('skadi-root')!, client, canvas);
  } else void bridge.start();
  requestAnimationFrame(frame);
}
mount().catch((error) => {
  console.error(error);
  bootstrap.textContent = String(error);
});
