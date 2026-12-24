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

import { currentScene } from '../../../testing/sceneInspection';

// Physical tile IDs and the shared instance buffer persist across replay seeks.
// These read-only handles expose the native pool; there are no per-tile JS meshes.
class TileRoot {
  constructor(
    readonly uniqueId: number,
    private readonly id: number
  ) {}
  private pose() {
    return currentScene()
      ?.inspect()
      .tiles.find((tile: { id: number; visible: boolean }) => tile.id === this.id && tile.visible);
  }
  get rotation() {
    const rotation = this.pose()?.rotation ?? [0, 0, 0];
    return { x: rotation[0], y: rotation[1], z: rotation[2] };
  }
  get metadata() {
    const pose = this.pose();
    return {
      skadiZone: pose?.zone,
      skadiSeat: pose?.seat,
      skadiTileId: this.id,
      skadiAnimations: currentScene()?.inspect().animationCounts?.[this.id] ?? {},
    };
  }
  get position() {
    return currentScene()
      ?.inspect()
      .tiles.find((t: { id: number }) => t.id === this.id)?.position;
  }
}
class TileHandle {
  private readonly root: TileRoot;
  constructor(private readonly id: number) {
    this.root = new TileRoot(id + 1, id);
  }
  getId() {
    return this.id;
  }
  getRoot() {
    return this.root;
  }
  prepareFade() {
    // Fade geometry and programs are shared and warmed by Rust's table loader.
    // This notification marks actual fade starts for the development budget probe.
    if (!currentScene()) throw new Error('The Rust surface is unavailable');
  }
}
class InstanceBatch {
  readonly name = 'tile_base_instances';
  clone(): never {
    throw new Error('Rust tile geometry is shared by the instance buffer');
  }
}
export const tileBatch = new InstanceBatch();
const pool = Array.from({ length: 136 }, (_, id) => new TileHandle(id));
export const TileStore = { values: (_scene?: unknown) => pool };
let previous = new Map<number, number>();
export function syncTiles() {
  const counts = currentScene()?.inspect().animationCounts ?? {};
  const next = new Map<number, number>();
  for (const [key, value] of Object.entries(counts)) {
    const id = Number(key),
      animations = value as Record<string, number>;
    const fades = (animations.draw ?? 0) + (animations.discard ?? 0) + (animations.meld ?? 0);
    if (id >= 0 && id < 136 && fades > (previous.get(id) ?? 0)) pool[id].prepareFade();
    next.set(id, fades);
  }
  previous = next;
}
