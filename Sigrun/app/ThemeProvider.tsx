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

import { EmotionCache } from '@emotion/cache';
import { MantineProvider, createTheme, v8CssVariablesResolver } from '@mantine/core';
import { MantineEmotionProvider, emotionTransform } from '@mantine/emotion';
import { ReactNode, useMemo } from 'react';
import { Storage } from '../../Common/storage';
import { emotionCache as browserEmotionCache } from './emotion/cache';
import { colorSchemeManager } from './helpers/colorSchemeManager';
import { getThemeOptions } from './helpers/theme';
import '@mantine/core/styles.css';
import '@mantine/nprogress/styles.css';

export function ThemeProvider({
  children,
  storage,
  dimmed,
  emotionCache = browserEmotionCache,
}: {
  children: ReactNode;
  storage: Storage;
  dimmed: boolean;
  emotionCache?: EmotionCache;
}) {
  const manager = useMemo(() => colorSchemeManager(storage), [storage]);
  const theme = useMemo(() => createTheme(getThemeOptions(dimmed)), [dimmed]);

  return (
    <MantineProvider
      theme={theme}
      colorSchemeManager={manager}
      defaultColorScheme='light'
      cssVariablesResolver={v8CssVariablesResolver}
      stylesTransform={emotionTransform}
    >
      <MantineEmotionProvider cache={emotionCache}>{children}</MantineEmotionProvider>
    </MantineProvider>
  );
}
