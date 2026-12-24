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

/// <reference lib="webworker" />
import init, { prepare_geometry, prepare_title, prepare_raster } from '../pkg/skadi_rust';
const host = self as unknown as DedicatedWorkerGlobalScope;
let wasm: Promise<unknown> | undefined;
type PreparedImage = { bitmap: ImageBitmap; users: number };
const images = new Map<string, PreparedImage>();
const decoding = new Map<string, { promise: Promise<PreparedImage>; users: number }>();
const generations = new Map<string, number>();
const loading = new Map<string, AbortController>();
const ephemeral = (key: string) => key.includes('/backgrounds/');
function trim() {
  for (const [key, image] of images) {
    if (images.size <= 12) break;
    if (image.users) continue;
    image.bitmap.close();
    images.delete(key);
  }
}
function release(key: string, image: PreparedImage) {
  image.users--;
  if (!image.users && (ephemeral(key) || images.get(key) !== image)) {
    image.bitmap.close();
    if (images.get(key) === image) images.delete(key);
  }
  trim();
}
async function acquireImage(key: string): Promise<PreparedImage> {
  const cached = images.get(key);
  if (cached) {
    cached.users++;
    images.delete(key);
    images.set(key, cached);
    return cached;
  }
  let pending = decoding.get(key);
  if (!pending) {
    const job = { users: 0, promise: undefined as unknown as Promise<PreparedImage> };
    job.promise = decodeImage(key, () => job.users);
    pending = job;
    decoding.set(key, job);
  }
  // Reserve the lease before awaiting decoding. A concurrent completed job
  // must not evict this bitmap before its waiting consumers resume.
  pending.users++;
  try {
    return await pending.promise;
  } finally {
    if (decoding.get(key) === pending) decoding.delete(key);
  }
}
async function decodeImage(key: string, reservedUsers: () => number): Promise<PreparedImage> {
  const generation = generations.get(key) ?? 0;
  const controller = new AbortController();
  loading.set(key, controller);
  try {
    const response = await fetch(key, { signal: controller.signal, cache: 'force-cache' });
    if (!response.ok) throw new Error(`Unable to load artwork (${response.status})`);
    const blob = await response.blob();
    const decoded = await createImageBitmap(blob);
    let bitmap = decoded;
    if (ephemeral(key) || key.includes('mahjong-cafe-anime')) {
      try {
        const canvas = new OffscreenCanvas(decoded.width, decoded.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Offscreen 2D context unavailable');
        context.drawImage(decoded, 0, 0);
        bitmap = canvas.transferToImageBitmap();
      } finally {
        decoded.close();
      }
    }
    if ((generations.get(key) ?? 0) !== generation) {
      bitmap.close();
      throw new Error('Artwork preparation canceled');
    }
    const value = { bitmap, users: reservedUsers() };
    images.set(key, value);
    return value;
  } finally {
    if (loading.get(key) === controller) loading.delete(key);
  }
}
host.addEventListener('message', async ({ data: { id, kind, key: resource, options } }) => {
  const key = kind === 'ready' ? '' : new URL(resource, host.location.href).href;
  try {
    let value: unknown,
      transfer: Transferable[] = [];
    if (kind === 'ready') {
      const context = new OffscreenCanvas(1, 1).getContext('2d');
      value = typeof createImageBitmap === 'function' && !!context && 'filter' in context;
    } else if (kind === 'release') {
      generations.set(key, (generations.get(key) ?? 0) + 1);
      loading.get(key)?.abort();
      decoding.delete(key);
      const prepared = images.get(key);
      if (prepared && !prepared.users) prepared.bitmap.close();
      images.delete(key);
    } else if (kind === 'image') {
      const prepared = await acquireImage(key);
      try {
        const bitmap = await createImageBitmap(prepared.bitmap);
        value = { bitmap };
        transfer = [bitmap];
      } finally {
        release(key, prepared);
      }
    } else if (kind === 'model') {
      const response = await fetch(key);
      if (!response.ok) throw new Error(`Unable to load geometry (${response.status})`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      await (wasm ??= init());
      const vertices = prepare_geometry(bytes, options);
      // wasm-bindgen returns an owned array. Never transfer WebAssembly.Memory.
      value = vertices;
      transfer = [vertices.buffer as ArrayBuffer];
    } else if (['title', 'raster'].includes(kind)) {
      await (wasm ??= init());
      const prepared = await acquireImage(key);
      try {
        Object.assign(prepared.bitmap, {
          naturalWidth: prepared.bitmap.width,
          naturalHeight: prepared.bitmap.height,
          src: key,
        });
        const settings = JSON.parse(options);
        const canvas = (kind === 'title'
          ? prepare_title(prepared.bitmap, settings.density)
          : prepare_raster(prepared.bitmap, options)) as unknown as OffscreenCanvas;
        const bitmap = await createImageBitmap(canvas, { premultiplyAlpha: 'none' });
        canvas.width = 1;
        canvas.height = 1;
        value = { bitmap };
        transfer = [bitmap];
      } finally {
        release(key, prepared);
      }
    } else throw new Error('Unknown Skadi preparation job');
    host.postMessage({ id, value }, transfer);
  } catch (error) {
    host.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
