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

import { FrameMetrics } from './frameMetrics';
import { currentScene } from './sceneInspection';
import { EngineStore } from './engineStore';

/** Optional real WebGL/frame measurements for development (?profile). */
export function attachSceneProfiler() {
  const scene = currentScene()!;
  const gl = scene.canvas.getContext('webgl2')!;
  const metrics = new FrameMetrics();
  let draws = 0,
    compilations = 0,
    baseline = 0,
    started = 0,
    previous: number | undefined,
    gap = 0;
  const restorations: Array<() => void> = [];
  for (const name of [
    'drawArrays',
    'drawElements',
    'drawArraysInstanced',
    'drawElementsInstanced',
    'compileShader',
  ] as const) {
    const original = gl[name];
    const replacement = (...args: unknown[]) => {
      if (name === 'compileShader') compilations++;
      else draws++;
      return Reflect.apply(original, gl, args);
    };
    Object.defineProperty(gl, name, { configurable: true, value: replacement });
    restorations.push(() => {
      Object.defineProperty(gl, name, { configurable: true, value: original });
    });
  }
  const before = EngineStore.LastCreatedScene.onBeforeRenderObservable.add(() => {
    started = performance.now();
    gap = previous === undefined ? 0 : started - previous;
    previous = document.hidden ? undefined : started;
    draws = 0;
  });
  const after = EngineStore.LastCreatedScene.onAfterRenderObservable.add(() => {
    const cpu = performance.now() - started;
    if (document.hidden) return;
    const status = scene.status(),
      rendering = scene.inspect();
    metrics.record({
      at: started,
      gapMs: gap,
      cpuMs: cpu,
      renderMs: cpu,
      meshesMs: 0,
      animationsMs: 0,
      gpuMs: null,
      drawCalls: draws,
      activeMeshes: rendering.tiles.length,
      animating: status.pending > 0 || status.cut === true || rendering.busyUntil > started,
      pendingStates: status.pending,
    });
  });
  const profiler = {
    reset() {
      metrics.reset();
      baseline = compilations;
      previous = undefined;
    },
    snapshot() {
      return {
        ...metrics.snapshot(),
        shaderCompilations: compilations - baseline,
        environment: {
          development: true,
          width: scene.canvas.width,
          height: scene.canvas.height,
          hardwareScaling: scene.canvas.clientWidth / scene.canvas.width,
          renderer: gl.getParameter(gl.RENDERER),
          hardwareInstancing: true,
        },
      };
    },
    dispose() {
      EngineStore.LastCreatedScene.onBeforeRenderObservable.remove(before);
      EngineStore.LastCreatedScene.onAfterRenderObservable.remove(after);
      for (const restore of restorations) restore();
    },
  };
  Object.assign(window, { __skadiPerformance: profiler });
  return profiler;
}
