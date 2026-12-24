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

function proxyAppend(url: string) {
  const sigrunHost = (import.meta.env.VITE_SIGRUN_URL ?? '').replace('https://', '');
  const proxyPrefix =
    typeof window !== 'undefined' ? window.location.host.replace(sigrunHost, '') : '';
  if (proxyPrefix) {
    return url.replace('https://', 'https://' + proxyPrefix);
  }
  return url;
}
export const env = {
  cookieDomain: (import.meta.env.VITE_COOKIE_DOMAIN as string) || null,
  urls: {
    gullveig: proxyAppend(import.meta.env.VITE_GULLVEIG_URL),
    forseti: proxyAppend(import.meta.env.VITE_FORSETI_URL),
    tyr: proxyAppend(import.meta.env.VITE_TYR_URL),
    sigrun: proxyAppend(import.meta.env.VITE_SIGRUN_URL),
    bragi: proxyAppend(import.meta.env.VITE_BRAGI_URL),
    hugin: proxyAppend(import.meta.env.VITE_HUGIN_URL),
    mimir: proxyAppend(import.meta.env.VITE_MIMIR_URL),
    frey: proxyAppend(import.meta.env.VITE_FREY_URL),
  },
};
