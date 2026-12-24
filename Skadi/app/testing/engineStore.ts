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

import { currentScene, invalidateSceneInspection } from './sceneInspection';
import { TileStore, tileBatch, syncTiles } from '../gui/scene/objects/tileStore';

/** Compatibility names for development pixel probes, backed by the single Rust surface.
 * This is not a scene engine: controls, canvases and upload revisions come from Rust.
 */
function observable() {
  const callbacks = new Set<() => void>();
  return {
    addOnce(callback: () => void) {
      const once = () => {
        callbacks.delete(once);
        callback();
      };
      callbacks.add(once);
      return once;
    },
    add(callback: () => void) {
      callbacks.add(callback);
      return callback;
    },
    remove(callback: () => void) {
      callbacks.delete(callback);
    },
    removeCallback(callback: () => void) {
      callbacks.delete(callback);
    },
    get size() {
      return callbacks.size;
    },
    notify() {
      for (const callback of callbacks) callback();
    },
  };
}
const endPaint = observable();
const beforeFrame = observable();
const afterFrame = observable();
const endFrame = observable();
const controls = new Map<string, ReturnType<typeof control>>();
function control(name: string) {
  const node = () =>
    currentScene()
      ?.controls()
      .find((c) => c.name === name);
  const measure = () => {
    const surface = currentScene()!.client.interface_canvas();
    const rect = node()?.rect ?? [0, 0, 0, 0];
    const ratio = surface.width / 1280;
    return {
      left: rect[0] * ratio,
      top: rect[1] * ratio,
      width: rect[2] * ratio,
      height: rect[3] * ratio,
    };
  };
  return {
    name,
    get alpha() {
      return node()?.alpha ?? 0;
    },
    get isVisible() {
      return (node()?.alpha ?? 0) > 0;
    },
    get opacity() {
      return node()?.alpha ?? 0;
    },
    get isLoaded() {
      return (node()?.naturalWidth ?? 0) > 0 && (node()?.naturalHeight ?? 0) > 0;
    },
    get domImage() {
      return currentScene()?.client.loaded_image(node()?.asset ?? node()?.name ?? '');
    },
    get sourceLeft() {
      return node()?.crop?.[0] ?? 0;
    },
    get sourceTop() {
      return node()?.crop?.[1] ?? 0;
    },
    get sourceWidth() {
      return node()?.crop?.[2] ?? 0;
    },
    get sourceHeight() {
      return node()?.crop?.[3] ?? 0;
    },
    get source() {
      return node()?.source;
    },
    get fontSizeInPixels() {
      return ((node()?.fontSize ?? 0) * currentScene()!.client.interface_canvas().width) / 1280;
    },
    get textHorizontalAlignment() {
      return node()?.textAlign === 'right' ? 1 : node()?.textAlign === 'center' ? 2 : 0;
    },
    get metadata() {
      return node()?.metadata ?? {};
    },
    get transformedMeasure() {
      return measure();
    },
    get _currentMeasure() {
      return measure();
    },
    get verticalBar() {
      return { value: currentScene()?.status().scroll ?? 0 };
    },
  };
}
const texture = {
  metadata: {} as Record<string, any>,
  get name() {
    if (currentScene()?.status().loading) return 'skadi_loading';
    const state = currentScene()?.state();
    if (state?.replay?.roundsOpen) return 'skadi_replay_rounds';
    return state?.currentMatchId
      ? state.currentGame?.roundConfirmationScreen
        ? 'skadi_round_results'
        : 'skadi_hud'
      : 'skadi_application_ui';
  },
  getContext: () => currentScene()!.client.interface_canvas().getContext('2d')!,
  getSize: () => {
    const canvas = currentScene()!.client.interface_canvas();
    return { width: canvas.width, height: canvas.height };
  },
  onEndRenderObservable: endPaint,
  getControlByName(name: string) {
    if (
      !currentScene()
        ?.controls()
        .some((c) => c.name === name)
    )
      return undefined;
    if (!controls.has(name)) controls.set(name, control(name));
    return controls.get(name);
  },
  getDescendants() {
    return (
      currentScene()
        ?.controls()
        .map((c) => this.getControlByName(c.name))
        .filter(Boolean) ?? []
    );
  },
};
const engine = {
  scenes: [] as unknown[],
  onEndFrameObservable: endFrame,
  loadingScreen: {
    displayLoadingUI: () => currentScene()!.client.loading_display(performance.now()),
    hideLoadingUI: () => currentScene()!.client.loading_hide(),
    setProgress: (progress: { completed: number; total: number }) =>
      currentScene()!.client.loading_progress(progress.completed, progress.total),
  },
  getRenderingCanvas: () => currentScene()?.canvas,
  getRenderWidth: () => currentScene()!.canvas.width,
  getRenderHeight: () => currentScene()!.canvas.height,
  get _gl() {
    return currentScene()?.canvas.getContext('webgl2');
  },
};
const scene = {
  get uid() {
    return 'skadi-rust-surface:' + (currentScene()?.state().replay?.seat ?? 0);
  },
  get activeCamera() {
    return { alpha: ((currentScene()?.state().replay?.seat ?? 0) * Math.PI) / 2 };
  },
  getCameraByName(name: string) {
    return currentScene()?.status().loading && name === 'replay-loading-camera'
      ? { name, viewport: [0, 0, 1280, 768] }
      : null;
  },
  meshes: [tileBatch],
  get transformNodes() {
    return TileStore.values().map((tile) => tile.getRoot());
  },
  get canvas() {
    return currentScene()?.canvas;
  },
  inspect: () => currentScene()!.inspect(),
  status: () => currentScene()!.status(),
  state: () => currentScene()!.state(),
  controls: () => currentScene()!.controls(),
  get textures() {
    const resources = Array.from(currentScene()?.client.loading_resources() ?? []) as {
      source: string;
      bitmap: ImageBitmap;
    }[];
    return [
      texture,
      ...resources.map((resource) => ({
        name: resource.source,
        getInternalTexture: () => ({ _buffer: resource.bitmap }),
      })),
    ];
  },
  get layers() {
    const live = currentScene();
    if (!live) return [];
    if (live.status().loading)
      return live
        .controls()
        .filter((c) => c.name.startsWith('loading-background') && c.source)
        .map((c) => ({ name: c.name, isEnabled: c.visible }));
    const info = JSON.parse(live.client.declaration_info());
    const actors = ['self', 'shimocha', 'toimen', 'kamicha'];
    // Prepared native textures persist while their quads are disabled. Enumerate
    // those resources as well as currently displayed declarations.
    const portraits = info.flatMap((data: any, side: number) => {
      const cut = live
        .inspect()
        .announcements.find((entry: any) => entry.actor === actors[side]) ?? {
        actor: actors[side],
        alpha: 0,
        texture: `skadi_cut_in_${actors[side]}`,
      };
      const native = live.client.declaration_canvas(side) as HTMLCanvasElement;
      if (!data?.character || !native) return [];
      return [
        {
          name: cut.texture,
          isBackground: false,
          isEnabled: cut.alpha > 0,
          color: { a: cut.alpha },
          texture: {
            name: cut.texture,
            getClassName: () => 'Texture',
            idealRatio: data.scale,
            metadata: {
              skadiCharacter: data.character,
              skadiCutInActor: cut.actor,
              skadiTitlePosition: { x: data.title[0], y: data.title[1] },
            },
            getContext: () => native.getContext('2d')!,
            getSize: () => ({ width: native.width, height: native.height }),
            getControlByName: (name: string) => {
              const rect =
                name === `hud-character-${cut.actor}`
                  ? data.image
                  : name === `hud-character-window-${cut.actor}`
                    ? data.window
                    : name === `hud-announcement-${cut.actor}`
                      ? data.root
                      : undefined;
              if (!rect) return undefined;
              return {
                leftInPixels: rect[0] * data.scale,
                topInPixels: rect[1] * data.scale,
                widthInPixels: rect[2] * data.scale,
                heightInPixels: rect[3] * data.scale,
                scaleX: name === `hud-character-${cut.actor}` ? data.mirror : 1,
              };
            },
          },
        },
      ];
    });
    // Legacy GUI names describe logical views of the one native overlay atlas;
    // these are not additional allocations or GPU draw-count measurements.
    const views = [
      'skadi_hud_backdrop',
      'skadi_hud',
      ...(live.state().replay ? ['skadi_replay_controls', 'skadi_replay_rounds'] : []),
    ];
    return [
      ...portraits,
      ...live
        .inspect()
        .declarationTitles.map((draw: { row: number; opacity: number; rect: number[] }) => ({
          name: 'skadi_declaration_title_layer',
          isEnabled: draw.opacity > 0,
          bind(effect: {
            setFloat4(name: string, ...values: number[]): void;
            setFloat(name: string, value: number): void;
          }) {
            effect.setFloat4('rect', ...draw.rect);
            effect.setFloat('row', draw.row);
            effect.setFloat('opacity', draw.opacity);
          },
        })),
      ...views.map((name) => ({
        name,
        isBackground: false,
        isEnabled: name !== 'skadi_replay_rounds' || !!live.state().replay?.roundsOpen,
        texture: { ...texture, name, getClassName: () => 'AdvancedDynamicTexture' },
      })),
    ];
  },
  getEngine: () => engine,
  onBeforeRenderObservable: beforeFrame,
  onAfterRenderObservable: afterFrame,
};
engine.scenes.push(scene);
export const EngineStore = {
  Instances: [engine],
  LastCreatedEngine: engine,
  LastCreatedScene: scene,
};
let revision: number | undefined = -1;
let version: number | undefined = -1;
export function beforeRustFrame() {
  invalidateSceneInspection();
  currentScene()?.client.probe_frames(endFrame.size > 0);
  beforeFrame.notify();
}
export function afterRustFrame() {
  invalidateSceneInspection();
  const client = currentScene()?.client;
  const currentVersion = client?.scene_revision();
  if (currentVersion !== version) {
    version = currentVersion;
    syncTiles();
  }
  const next = client?.interface_revision();
  if (next !== revision) {
    revision = next;
    endPaint.notify();
  }
  afterFrame.notify();
  endFrame.notify();
}
