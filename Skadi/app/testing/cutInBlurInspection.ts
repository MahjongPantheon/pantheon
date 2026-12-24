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

import { currentScene } from './sceneInspection';
/** Read the real framebuffer copy and draw counters owned by the native blur pass. */
export function cutInBlurState(_canvas: HTMLCanvasElement) {
  return JSON.parse(currentScene()!.client.cut_in_blur_state());
}
export function compareCutInBlur(canvas: HTMLCanvasElement) {
  const scene = currentScene()!,
    client = scene.client;
  const gl = canvas.getContext('webgl2')!;
  const width = canvas.width,
    height = canvas.height;
  const now = performance.now(),
    date = Date.now();
  function sample(enabled: boolean) {
    client.set_cut_in_blur(enabled);
    client.frame(now, date);
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  }
  try {
    const baseline = sample(false),
      before = cutInBlurState(canvas),
      blurred = sample(true),
      after = cutInBlurState(canvas);
    const info = JSON.parse(client.declaration_info());
    const panels = JSON.parse(client.scene_inspect())
      .announcements.filter((cut: any) => cut.alpha === 1)
      .map((cut: any) => {
        const side = ['self', 'shimocha', 'toimen', 'kamicha'].indexOf(cut.actor),
          data = info[side];
        const native = client.declaration_canvas(side) as HTMLCanvasElement;
        const rect = data.rect as number[];
        const left = ((cut.x + rect[0]) * width) / 1280,
          top = ((cut.y + rect[1]) * height) / 768;
        const panelWidth = (rect[2] * width) / 1280,
          panelHeight = (rect[3] * height) / 768;
        const outlines = [
          [
            [0.3, 0.04],
            [1, 0],
            [0.72, 1],
            [0, 0.94],
          ],
          [
            [0, 0],
            [1, 0.2],
            [1, 1],
            [0.22, 0.76],
          ],
          [
            [0.3, 0],
            [1, 0],
            [0.72, 0.9],
            [0, 1],
          ],
          [
            [0, 0.2],
            [1, 0],
            [0.78, 0.76],
            [0, 1],
          ],
        ];
        const outline = outlines[side],
          [cx, cy] = outline[2],
          w = side % 2 ? 460 : 440,
          h = side === 0 ? 338.1 : 320;
        // The same inset boundary is drawn by the native background shader.
        const points = outline.map(([u, v]) => [
          ((cut.x + 1 + (cx + (u - cx) * 0.8) * (w - 2)) * width) / 1280,
          ((cut.y + 1 + (cy + (v - cy) * 0.8) * (h - 2)) * height) / 768,
        ]);
        return {
          left,
          top,
          panelWidth,
          panelHeight,
          points,
          size: { width: native.width, height: native.height },
          pixels: native.getContext('2d')!.getImageData(0, 0, native.width, native.height).data,
        };
      });
    let changedBackground = 0,
      changedOutside = 0,
      opaquePixels = 0,
      changedOpaque = 0,
      peakDelta = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4,
          topY = height - y - 0.5;
        const delta = Math.max(
          ...[0, 1, 2].map((channel) =>
            Math.abs(blurred[index + channel] - baseline[index + channel])
          )
        );
        let inside = false,
          opaque = false;
        for (const panel of panels) {
          inside ||= panel.points.every(([ax, ay]: number[], i: number) => {
            const [bx, by] = panel.points[(i + 1) % 4];
            return (
              ((bx - ax) * (topY - ay) - (by - ay) * (x + 0.5 - ax)) /
                Math.hypot(bx - ax, by - ay) >=
              -2
            );
          });
          const tx = Math.floor(((x + 0.5 - panel.left) / panel.panelWidth) * panel.size.width),
            ty = Math.floor(((topY - panel.top) / panel.panelHeight) * panel.size.height);
          if (tx < 2 || ty < 2 || tx >= panel.size.width - 2 || ty >= panel.size.height - 2)
            continue;
          let solid = true;
          for (let dy = -2; dy <= 2 && solid; dy++)
            for (let dx = -2; dx <= 2; dx++)
              if (panel.pixels[((ty + dy) * panel.size.width + tx + dx) * 4 + 3] !== 255) {
                solid = false;
                break;
              }
          opaque ||= solid;
        }
        if (opaque) opaquePixels++;
        if (delta <= 2) continue;
        peakDelta = Math.max(peakDelta, delta);
        if (!inside) changedOutside++;
        if (opaque) changedOpaque++;
        else if (inside) changedBackground++;
      }
    return {
      changedBackground,
      changedOutside,
      opaquePixels,
      changedOpaque,
      peakDelta,
      captures: after.captures - before.captures,
      draws: after.draws - before.draws,
      size: after.size,
      width,
      height,
      glError: gl.getError(),
    };
  } finally {
    client.set_cut_in_blur(true);
  }
}
