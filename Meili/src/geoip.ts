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

import { isIP } from 'node:net';
import { resolve } from 'node:path';
import { open, type CityResponse } from 'maxmind';
import { countries } from './data/countries.js';
import { timezones } from './data/timezones.js';

export type Lookup = (ip: string) => CityResponse | null;

export async function loadLookup(
  databasePath = resolve('bin/GeoLite2-City.mmdb')
): Promise<Lookup> {
  try {
    // Each worker opens the database once and reuses its reader and lookup cache.
    const reader = await open<CityResponse>(databasePath);
    return (ip) => reader.get(ip);
  } catch (error) {
    // Like the PHP service, missing GeoIP data must not prevent listing choices.
    console.error('Unable to open GeoIP database; IP preferences are unavailable', error);
    return () => null;
  }
}

export function getData(action: string, address: string, lookup: Lookup) {
  // PHP returned JSON null for unsupported actions.
  if (action !== 'get_countries' && action !== 'get_timezones') {
    return null;
  }
  const ip = address.startsWith('::ffff:') ? address.slice(7) : address;
  let record: CityResponse | null = null;
  if (isIP(ip)) {
    record = lookup(ip);
  }
  if (action === 'get_countries') {
    return { countries, preferredByIp: record?.country?.iso_code?.toUpperCase() ?? '' };
  }
  return { timezones, preferredByIp: record?.location?.time_zone ?? '' };
}
