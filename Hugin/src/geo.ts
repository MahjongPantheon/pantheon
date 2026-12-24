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

import { open, type CityResponse, type CountryResponse } from 'maxmind';
import { isIP } from 'node:net';
import { resolve } from 'node:path';

export type GeoLookup = (address: string) => { country: string; city: string };
export async function loadGeo(): Promise<GeoLookup> {
  try {
    const [cities, countries] = await Promise.all([
      open<CityResponse>(resolve('bin/GeoLite2-City.mmdb')),
      open<CountryResponse>(resolve('bin/GeoLite2-Country.mmdb')),
    ]);
    return (address) => {
      const first = address.split(',')[0].trim();
      const ip = first.startsWith('::ffff:') ? first.slice(7) : first;
      if (!isIP(ip)) return { country: '', city: '' };
      return {
        country: countries.get(ip)?.country?.names?.en ?? '',
        city: cities.get(ip)?.city?.names?.en ?? '',
      };
    };
  } catch {
    console.error('GeoLite databases unavailable; analytics will omit location');
    return () => ({ country: '', city: '' });
  }
}
