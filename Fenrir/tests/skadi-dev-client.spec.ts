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

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';
import { interfaceScreen } from './utils/skadi-interface';

test('generated API clients load current exports without an immutable Vite dependency bundle', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const origin = process.env.SKADI_URL!;
  const application = await request.get(origin);
  test.skip(
    !(await application.text()).includes('/@vite/client'),
    'Requires the Vite development server'
  );
  const api = await request.get(new URL('/app/backend/api/TwirpApi.ts', origin).href);
  await expect(api).toBeOK();
  const source = await api.text();
  expect(source).not.toContain('/.vite/deps/tsclients_proto_frey');
  const client =
    source.match(/from ["']([^"']*\/Common\/tsclients\/proto\/frey\.pb[^"']*)["']/)?.[1] ?? '';
  expect(client).toBeTruthy();
  const generated = await request.get(new URL(client, origin).href);
  await expect(generated).toBeOK();
  expect(generated.headers()['cache-control']).not.toContain('immutable');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin);
  await interfaceScreen(page, 'login');
  expect(
    await page.evaluate(async (path) => typeof (await import(path)).BuyOnlineMagicTool, client)
  ).toBe('function');
  await page.reload();
  await interfaceScreen(page, 'login');
  expect(errors).toEqual([]);
});
