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

import { MantineColorScheme, MantineColorSchemeManager } from '@mantine/core';
import { Storage } from '../../../Common/storage';

// See also Tyr/app/services/themes.ts - we use names from there to sync themes
const themeToLocal: (theme?: string | null) => string = (theme): MantineColorScheme => {
  return ({
    day: 'light',
    night: 'dark',
  }[theme ?? 'day'] ?? 'light') as MantineColorScheme;
};

const themeFromLocal: (theme?: 'light' | 'dark' | 'auto') => string = (theme) => {
  return (
    {
      light: 'day',
      dark: 'night',
      auto: 'day',
    }[theme ?? 'light'] ?? 'day'
  );
};

export function colorSchemeManager(storage: Storage): MantineColorSchemeManager {
  return {
    get: (defaultValue): MantineColorScheme => {
      const themeValue = storage.getTheme();
      const currentThemeValue = themeValue ? themeToLocal(themeValue) : defaultValue;

      return currentThemeValue as MantineColorScheme;
    },

    set: (value) => {
      storage.setTheme(themeFromLocal(value));
    },

    subscribe: () => {},

    unsubscribe: () => {},

    clear: () => {
      storage.deleteTheme();
    },
  };
}
