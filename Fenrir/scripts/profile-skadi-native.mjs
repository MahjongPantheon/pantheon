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

import { chromium } from '@playwright/test';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
(async () => {
  const label = process.argv[2] ?? 'capture';
  if (!/^[a-zA-Z0-9_-]+$/.test(label)) throw new Error('Use a simple profile label');
  const base = process.env.SKADI_URL ?? 'http://skadi.pantheon.local';
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const [name, path] of [
      ['menu', '/screen-preview?embedded=1&screen=home'],
      ['game', '/__scene-tests__'],
    ]) {
      const context = await browser.newContext({
          viewport: { width: 960, height: 720 },
          deviceScaleFactor: 1,
        }),
        page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const session = await context.newCDPSession(page),
        events = [];
      session.on('Tracing.dataCollected', (e) => events.push(...e.value));
      await session.send('Performance.enable', { timeDomain: 'threadTicks' });
      const metrics = async () =>
        Object.fromEntries(
          (await session.send('Performance.getMetrics')).metrics
            .filter((e) =>
              ['ScriptDuration', 'TaskDuration', 'LayoutDuration', 'RecalcStyleDuration'].includes(
                e.name
              )
            )
            .map((e) => [e.name, e.value * 1000])
        );
      const initial = await metrics();
      await session.send('Tracing.start', {
        categories: 'toplevel,devtools.timeline,blink.user_timing',
        options: 'record-as-much-as-possible',
      });
      const started = Date.now();
      await page.goto(new URL(path, base).href);
      if (name === 'menu')
        await page.waitForFunction(
          () => document.querySelector('#skadi-root')?.getAttribute('data-preview-ready') === 'true'
        );
      else {
        await page.waitForFunction(() => window.__skadiSceneTest);
        await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      }
      const readyMs = Date.now() - started;
      await page.evaluate(async () => {
        const { currentScene } = await import('/app/testing/sceneInspection.ts');
        const client = currentScene().client,
          frame = client.frame.bind(client);
        window.__skadiCpuProfileFrames = 0;
        client.frame = (...args) => {
          window.__skadiCpuProfileFrames++;
          return frame(...args);
        };
      });
      const atReady = await metrics();
      await page.waitForTimeout(10000);
      const final = await metrics();
      const frames = await page.evaluate(() => window.__skadiCpuProfileFrames);
      const complete = new Promise((resolve) => {
        session.once('Tracing.tracingComplete', resolve);
      });
      await session.send('Tracing.end');
      await complete;
      const metadata = [
        ...new Map(
          events.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e])
        ).values(),
      ];
      const totals = metadata
        .filter((e) => e.args.name === 'CrRendererMain' || /worker/i.test(e.args.name))
        .map((meta) => {
          const tasks = events.filter(
            (e) =>
              e.pid === meta.pid && e.tid === meta.tid && e.ph === 'X' && e.name.endsWith('RunTask')
          );
          const long = tasks
            .filter((e) => e.dur >= 50000)
            .map((e) => ({
              wallMs: e.dur / 1000,
              threadMs: e.tdur == null ? null : e.tdur / 1000,
            }));
          return {
            pid: meta.pid,
            tid: meta.tid,
            name: meta.args.name,
            tasks: tasks.length,
            wallMs: tasks.reduce((n, e) => n + e.dur, 0) / 1000,
            threadMs: tasks.some((e) => e.tdur != null)
              ? tasks.reduce((n, e) => n + (e.tdur ?? 0), 0) / 1000
              : null,
            long,
          };
        });
      const subtract = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] - b[k]]));
      const report = {
        label,
        name,
        readyMs,
        cpuMs: { startup: subtract(atReady, initial), steady10s: subtract(final, atReady) },
        frames,
        steadyTaskCpuPerFrameMs: (final.TaskDuration - atReady.TaskDuration) / Math.max(1, frames),
        threads: totals.filter(
          (t) => t.name === 'CrRendererMain' || t.name.includes('DedicatedWorker')
        ),
        errors,
      };
      console.log(JSON.stringify(report));
      const out = fileURLToPath(new URL('../profiles.local/threads/', import.meta.url));
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(`${out}/${label}-${name}.json`, JSON.stringify(report, null, 2));
      fs.writeFileSync(
        `${out}/${label}-${name}.trace.json.gz`,
        zlib.gzipSync(JSON.stringify({ traceEvents: events }))
      );
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
