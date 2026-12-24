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

import { sceneObservers } from './sceneObservers';
import type { Client } from '../../pkg/skadi_rust';
import type { canvasControls } from '../../web/inspection';

export type RustScene = {
  client: Client;
  canvas: HTMLCanvasElement;
  controls: () => ReturnType<typeof canvasControls>;
  state: () => any;
  status: () => any;
  inspect: () => any;
  readonly transformNodes: Array<{ metadata: { skadiScoreSeat: number; skadiScore: number } }>;
};
let live: RustScene | undefined;
let cached: any;
let cachedDimensions = '';
export function invalidateSceneInspection() {
  cached = undefined;
}

export function attachScene(
  client: Client,
  canvas: HTMLCanvasElement,
  controls: () => ReturnType<typeof canvasControls>
): RustScene {
  live = {
    client,
    canvas,
    controls,
    get transformNodes() {
      // Read-only handles for the four score surfaces actually submitted by Rust.
      return (live!.inspect().scores as number[]).map((score, seat) => ({
        metadata: { skadiScoreSeat: seat, skadiScore: score },
      }));
    },
    state: () => JSON.parse(client.scene_state()),
    status: () => JSON.parse(client.status()),
    inspect: () => {
      const dimensions = canvas.width + 'x' + canvas.height;
      if (!cached || dimensions !== cachedDimensions) {
        cached = JSON.parse(client.scene_inspect());
        cachedDimensions = dimensions;
      }
      return cached;
    },
  };
  return live;
}
export const currentScene = () => live;
export function inspectHud(scene = live) {
  return (
    scene
      ?.controls()
      .filter((c) => c.role === 'button' && c.visible && c.metadata?.hudId)
      .map((c) => ({
        id: c.name.startsWith('choice-')
          ? c.name
          : c.command === 'expand'
            ? 'auto-expand'
            : ['continue', 'winnerNext'].includes(c.command)
              ? 'confirm'
              : c.command.replace(/^auto:/, 'auto-'),
        label: c.label,
        enabled: c.enabled,
        border: c.border ?? 0,
        x: c.bounds.x + c.bounds.width / 2,
        y: c.bounds.y + c.bounds.height / 2,
        width: c.bounds.width,
        height: c.bounds.height,
      })) ?? []
  );
}
export function inspectWallCount(scene = live) {
  return scene?.state().currentRound?.tilesRemaining;
}

export function inspectTiles(scene = live) {
  return scene?.inspect().tiles ?? [];
}
export function pointForTile(
  scene: RustScene,
  query: { tileId?: number; seat?: number; zone?: string }
) {
  const tile = scene
    .inspect()
    .tiles.find(
      (t: { id: number; seat: number; zone: string }) =>
        (query.tileId === undefined || t.id === query.tileId) &&
        (query.seat === undefined || t.seat === query.seat) &&
        (query.zone === undefined ||
          (t.zone === 'River' ? 'discard' : t.zone.toLowerCase()) === query.zone)
    );
  if (!tile) throw new Error('Tile is not rendered: ' + JSON.stringify(query));
  const [x, y, w, h] = tile.bounds;
  const box = scene.canvas.getBoundingClientRect();
  return {
    x: box.x + ((x + w / 2) * box.width) / 1280,
    y: box.y + ((y + h / 2) * box.height) / 768,
  };
}

export function inspectRiichiSticks(scene = live) {
  return scene?.inspect().riichiSticks ?? [];
}

/** Bounds of the actual native draw records and the viewport used for this frame. */
export async function inspectReplayLayout(scene = live!) {
  const controls = scene.controls(),
    box = scene.canvas.getBoundingClientRect();
  const node = (name: string) => controls.find((c) => c.name === name);
  const strip = node('replay-wall-strip');
  const viewport = scene.inspect().viewport as [number, number, number];
  return {
    canvas: { left: box.left, top: box.top, width: box.width },
    table: {
      left: box.left + (viewport[0] / 1280) * box.width,
      top: box.top + (viewport[1] / 768) * box.height,
      height: viewport[2],
    },
    wall: {
      shown: !!strip?.visible,
      scrollOffset: strip?.metadata?.scrollOffset ?? 0,
      top: strip?.bounds.y ?? box.top,
      bottom: strip ? strip.bounds.y + strip.bounds.height : box.top,
      tiles: controls
        .filter((c) => c.name.startsWith('replay-wall-tile-'))
        .map((c) => ({ ...c.metadata, tile: c.metadata?.tile ?? undefined, alpha: c.alpha })),
    },
    deadWall: {
      shown: !!node('replay-dead-wall')?.visible,
      doraShown: controls.some((c) => c.name === 'hud-dora-0' && c.visible),
      tiles: controls
        .filter((c) => c.name.startsWith('replay-dead-wall-tile-'))
        .map((c) => ({ ...c.metadata, tile: c.metadata?.tile ?? undefined, alpha: c.alpha })),
    },
    infoAxes: scene.inspect().infoAxes,
  };
}
export function projectedTileBounds(_scene = live) {
  const scene = live!,
    box = scene.canvas.getBoundingClientRect();
  return scene
    .inspect()
    .tiles.filter((tile: any) => tile.visible)
    .map((tile: any) => {
      const [x, y, w, h] = tile.bounds;
      return {
        tileId: tile.tileId,
        zone: tile.zone,
        seat: tile.seat,
        left: box.left + (x / 1280) * box.width,
        top: box.top + (y / 768) * box.height,
        right: box.left + ((x + w) / 1280) * box.width,
        bottom: box.top + ((y + h) / 768) * box.height,
      };
    });
}

export function inspectRoundResults(_scene = live) {
  return sceneObservers().roundResults();
}
export function inspectHudAnnouncements(scene = live) {
  return scene?.inspect().announcements ?? [];
}
