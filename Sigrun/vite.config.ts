/*  Sigrun: rating tables and statistics frontend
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

import { runtimeEnvironment } from '../Common/ContainerRuntime/vite-runtime-env.mjs';

import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tsconfigPaths from 'vite-tsconfig-paths';
import { VitePWA } from 'vite-plugin-pwa';
import { createGameApi } from './app/services/gameApi';

export default defineConfig({
  optimizeDeps: { exclude: ['tsclients'] },
  ssr: {
    noExternal: ['tsclients'],
  },
  plugins: [
    runtimeEnvironment(),
    {
      name: 'public-game-api',
      configureServer(server) {
        server.middlewares.use(
          createGameApi({
            ...process.env,
            ...loadEnv(server.config.mode, server.config.envDir, ''),
          })
        );
      },
    },
    react(),
    tsconfigPaths(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true,
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,gif,woff2}'],
        // Online navigations need request-specific SSR HTML. Use the static shell
        // only when offline; the client renders it without hydration data.
        directoryIndex: null,
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkOnly',
            options: { precacheFallback: { fallbackURL: 'index.html' } },
          },
        ],
      },
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Sigrun ratings viewer',
        short_name: 'PantheonViewer',
        description: 'Mahjong pantheon ratings viewer',
        theme_color: '#cccccc',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      // /esm/icons/index.mjs only exports the icons statically, so no separate chunks are created
      '@tabler/icons-react': '@tabler/icons-react/dist/esm/icons/index.mjs',
    },
  },
  server: {
    watch: {
      ignored: [
        '**/{coverage,dist,build,dev-dist,vendor,.pnpm-store,tmp,temp,test-results,playwright-report,blob-report}/**',
        '**/*.log',
        '**/*.tsbuildinfo',
      ],
    },
    port: 4002,
    allowedHosts: ['sigrun.pantheon.local'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: function manualChunks(id) {
          if (
            id.includes('BarGraph') ||
            id.includes('LineGraph') ||
            id.includes('chartjs-plugin-zoom') ||
            id.includes('react-chartjs-2') ||
            id.includes('chart.js')
          ) {
            return 'graphs';
          }
          if (id.includes('node_modules')) {
            return 'vendor';
          }
        },
      },
    },
  },
});
