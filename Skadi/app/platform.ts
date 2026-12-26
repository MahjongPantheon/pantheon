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

import Bowser from 'bowser';

type BrowserNavigator = Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> & {
  userAgentData?: Bowser.ClientHints;
};

/** Phones and tablets are mobile; a desktop touch screen alone does not qualify. */
export function detectPlatform(source: BrowserNavigator) {
  const parsed = Bowser.parse(source.userAgent || 'unknown', source.userAgentData);
  const ipad = source.platform === 'MacIntel' && source.maxTouchPoints > 1;
  const platform = ipad ? 'tablet' : parsed.platform.type;
  return {
    browser: parsed.browser,
    os: ipad ? { name: 'iPadOS' } : parsed.os,
    platform,
    mobile: platform === 'mobile' || platform === 'tablet' || source.userAgentData?.mobile === true,
  };
}

export const clientPlatform = detectPlatform(navigator);
export const isMobileDevice = () => clientPlatform.mobile;
export const needsLandscapeOrientation = () => isMobileDevice() && innerWidth < innerHeight;
