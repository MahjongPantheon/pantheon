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

export type FrameSample = {
  at: number;
  gapMs: number;
  cpuMs: number;
  renderMs: number;
  meshesMs: number;
  animationsMs: number;
  gpuMs: number | null;
  drawCalls: number;
  activeMeshes: number;
  animating: boolean;
  pendingStates: number;
};

/** A bounded recording. Summaries are computed only when requested, never each frame. */
export class FrameMetrics {
  private readonly frames: FrameSample[] = [];
  private cursor = 0;
  private total = 0;
  private longFrames = 0;

  constructor(private readonly capacity = 600) {}

  record(sample: FrameSample) {
    this.frames[this.cursor] = sample;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.total++;
    if (sample.gapMs > 50) this.longFrames++;
  }

  reset() {
    this.frames.length = 0;
    this.cursor = 0;
    this.total = 0;
    this.longFrames = 0;
  }

  snapshot() {
    const frames =
      this.frames.length < this.capacity
        ? [...this.frames]
        : [...this.frames.slice(this.cursor), ...this.frames.slice(0, this.cursor)];
    const distribution = (values: number[]) => {
      values.sort((a, b) => a - b);
      const quantile = (fraction: number) =>
        values[Math.min(values.length - 1, Math.floor(values.length * fraction))] ?? 0;
      return { p50: quantile(0.5), p95: quantile(0.95), max: values.at(-1) ?? 0 };
    };
    return {
      totalFrames: this.total,
      longFrames: this.longFrames,
      retainedFrames: frames.length,
      gapMs: distribution(frames.map((frame) => frame.gapMs)),
      cpuMs: distribution(frames.map((frame) => frame.cpuMs)),
      gpuMs: frames.some((frame) => frame.gpuMs !== null)
        ? distribution(frames.flatMap((frame) => (frame.gpuMs === null ? [] : [frame.gpuMs])))
        : null,
      animationGapMs: distribution(
        frames.filter((frame) => frame.animating).map((frame) => frame.gapMs)
      ),
      frames,
    };
  }
}
