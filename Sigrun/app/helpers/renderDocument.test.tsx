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

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import createEmotionServer from '@emotion/server/create-instance';
import { createStyles } from '@mantine/emotion';
import { Helmet, HelmetProvider } from 'react-helmet-async';
import { Storage } from '../../../Common/storage';
import { StorageStrategyServer } from '../../../Common/storageStrategyServer';
import { ThemeProvider } from '../ThemeProvider';
import { createEmotionCache } from '../emotion/cache';
import { renderDocument } from './renderDocument';

const useStyles = createStyles({ header: { backgroundColor: '#617193', height: 44 } });

function Header() {
  const { classes } = useStyles();
  return (
    <div className={classes.header}>
      <div>Server header</div>
    </div>
  );
}

describe('server document rendering', () => {
  it('keeps metadata in the head and extracts header CSS independently for consecutive requests', () => {
    for (let request = 0; request < 2; request++) {
      const storage = new Storage();
      storage.setStrategy(new StorageStrategyServer());
      const cache = createEmotionCache();
      const stylesServer = createEmotionServer(cache);
      const { head, appHtml } = renderDocument(
        <HelmetProvider>
          <ThemeProvider storage={storage} dimmed={false} emotionCache={cache}>
            <Helmet>
              <title>Event list - Sigrun</title>
              <meta name='description' content='Ratings and statistics' />
              <link rel='help' href='https://example.com/help' />
            </Helmet>
            <Header />
          </ThemeProvider>
        </HelmetProvider>
      );
      expect(head).toContain('<title>Event list - Sigrun</title>');
      expect(head).toContain('Ratings and statistics');
      expect(head).toContain('https://example.com/help');
      expect(appHtml).not.toMatch(/<(title|meta|link)\b/);
      expect(appHtml).toContain('<div>Server header</div></div>');
      const styles = stylesServer.constructStyleTagsFromChunks(
        stylesServer.extractCriticalToChunks(appHtml)
      );
      expect(styles).toContain('data-emotion="cs ');
      expect(styles).toContain('#617193');
    }
  });
});
