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

import { EngineStore } from './engineStore';
export { EngineStore } from './engineStore';

/** Sample final GPU pixels after the surface overlay, independent of the ripple's uniforms. */
export function observeClickRipple(canvas: HTMLCanvasElement, point: { x: number; y: number }) {
  const engine = EngineStore.Instances.find((entry) => entry.getRenderingCanvas() === canvas)!;
  const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl'))!;
  const width = engine.getRenderWidth();
  const height = engine.getRenderHeight();
  const scale = width / 1280;
  const centerX = point.x * width;
  const centerY = (1 - point.y) * height;
  const left = Math.max(0, Math.floor(centerX - 170 * scale));
  const bottom = Math.max(0, Math.floor(centerY - 170 * scale));
  const regionWidth = Math.min(width - left, Math.ceil(340 * scale));
  const regionHeight = Math.min(height - bottom, Math.ceil(340 * scale));
  const pixels = new Uint8Array(regionWidth * regionHeight * 4);
  let baseline: Uint8Array | undefined;
  const frames: Array<{ changed: number; peakDelta: number; radius: number; outside: number }> = [];
  const observer = engine.onEndFrameObservable.add(() => {
    gl.readPixels(left, bottom, regionWidth, regionHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    baseline ??= pixels.slice();
    let changed = 0;
    let peakDelta = 0;
    let radius = 0;
    let outside = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const delta = Math.max(
        Math.abs(pixels[index] - baseline[index]),
        Math.abs(pixels[index + 1] - baseline[index + 1]),
        Math.abs(pixels[index + 2] - baseline[index + 2])
      );
      if (delta <= 1) continue;
      const pixel = index / 4;
      const distance =
        Math.hypot(
          left + (pixel % regionWidth) - centerX,
          bottom + Math.floor(pixel / regionWidth) - centerY
        ) / scale;
      changed++;
      peakDelta = Math.max(peakDelta, delta);
      radius = Math.max(radius, distance);
      if (distance > 145) outside++;
    }
    frames.push({ changed, peakDelta, radius, outside });
    if (frames.length > 40) frames.shift();
  });
  return { frames, stop: () => engine.onEndFrameObservable.remove(observer) };
}
