/*  Forseti: personal area & event control panel
 *  Copyright (C) 2023  o.klimenko aka ctizen
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/nprogress/styles.css';
import './pwa';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { PageTitleProvider } from './hooks/pageTitle';
import { Layout } from './Layout';
import { StorageProvider } from './hooks/storage';
import { ApiProvider } from './hooks/api';
import { AnalyticsProvider } from './hooks/analytics';
import { I18nProvider } from './hooks/i18n';
import { registerFrontErrorHandler } from './helpers/logFrontError';
import { EmbeddedLogin } from './pages/EmbeddedLogin';
import { EmbeddedNickname } from './pages/EmbeddedNickname';
import { embeddedNicknamePath } from '../../Common/embeddedNickname';
import { embeddedLoginPath } from '../../Common/embeddedLogin';

const Content = () => {
  if (window.location.pathname === embeddedNicknamePath) return <EmbeddedNickname />;
  return window.location.pathname === embeddedLoginPath ? (
    <EmbeddedLogin />
  ) : (
    <Layout>
      <App />
    </Layout>
  );
};
registerFrontErrorHandler();
const root = createRoot(document.getElementById('forseti-root')!);
window.addEventListener('DOMContentLoaded', () => {
  root.render(
    <React.StrictMode>
      <PageTitleProvider>
        <StorageProvider>
          <I18nProvider>
            <AnalyticsProvider>
              <ApiProvider>
                <Content />
              </ApiProvider>
            </AnalyticsProvider>
          </I18nProvider>
        </StorageProvider>
      </PageTitleProvider>
    </React.StrictMode>
  );
});
