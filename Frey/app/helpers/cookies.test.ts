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

import type { IncomingMessage } from 'http';
import { parseCookies } from './cookies';

const request = (cookie?: string) => ({ headers: { cookie } }) as IncomingMessage;

it('returns no cookies when the header is absent or empty', () => {
  expect(parseCookies(request())).toEqual({});
  expect(parseCookies(request(''))).toEqual({});
});

it('decodes values, trims whitespace and preserves embedded equals signs', () => {
  expect(
    parseCookies(request(' token = a=b=c ; name = %E6%97%A5 ; empty=; =ignored; flag; token=last'))
  ).toEqual({
    token: 'last',
    name: '日',
  });
});

it('rejects malformed URI encoding', () => {
  expect(() => parseCookies(request('name=%zz'))).toThrow(URIError);
});
