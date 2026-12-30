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

import { fileURLToPath } from 'node:url';
import { skadiModels } from './web/model-assets.mjs';
import { skadiRasterAssets } from './web/raster-assets.mjs';
import { developmentHeartbeat } from './web/development-heartbeat.mjs';
import { VitePWA } from 'vite-plugin-pwa';
import { runtimeEnvironment } from '../Common/ContainerRuntime/vite-runtime-env.mjs';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));
export default {
  envDir: path('.'),
  publicDir: path('./public'),
  resolve: {
    alias: {
      'socket.io-client': path('./web/socket.ts'),
      tsclients: path('../Common/tsclients'),
      types: path('./app/types.ts'),
      'workbox-window': path('./node_modules/workbox-window/build/workbox-window.prod.mjs'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 4014,
    strictPort: true,
    allowedHosts: ['skadi.pantheon.local', 'skadi.pantheon.internal'],
  },
  optimizeDeps: { exclude: ['tsclients'] },
  build: { assetsInlineLimit: 0 },
  plugins: [
    runtimeEnvironment(),
    developmentHeartbeat(),
    skadiModels(),
    skadiRasterAssets(),
    {
      name: 'enforce-rust-renderer',
      generateBundle(_, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.type !== 'chunk') continue;
          for (const id of Object.keys(file.modules)) {
            if (id.includes('@babylonjs/'))
              this.error('Babylon modules are not allowed in Skadi: ' + id);
          }
        }
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'ASSETS-LICENSE.txt'],
      workbox: {
        globPatterns: ['**/*.{wasm,js,html,css,ico,woff2}', 'pwa-*.png', 'assets/tile-perch-*.*'],
        globIgnores: ['runtime-env.js'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/replays\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.origin === self.location.origin && url.pathname === '/runtime-env.js',
            handler: 'NetworkFirst',
            options: { cacheName: 'skadi-runtime-env', networkTimeoutSeconds: 3 },
          },
          {
            urlPattern: ({ url }) =>
              url.origin === self.location.origin &&
              /^\/assets\/.*\.(avif|gif|jpe?g|png|svg|webp|glb|mp3|ogg|wav|mp4|webm|woff2?)$/.test(
                url.pathname
              ),
            handler: 'CacheFirst',
            options: {
              cacheName: 'skadi-resources',
              matchOptions: { ignoreSearch: true },
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      manifest: {
        name: 'Little Sparrow',
        short_name: 'Little Sparrow',
        display: 'fullscreen',
        orientation: 'landscape',
        theme_color: '#080b16',
        background_color: '#080b16',
        icons: [192, 512].map((size) => ({
          src: '/pwa-' + size + 'x' + size + '.png',
          sizes: size + 'x' + size,
          type: 'image/png',
          purpose: 'any maskable',
        })),
      },
    }),
  ],
};
