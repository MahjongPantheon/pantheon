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

import { preview } from 'vite';

// Disposable internal listener; no publication or served development files change.
const server = await preview({
  configFile: false,
  preview: {
    host: '0.0.0.0',
    port: 0,
    strictPort: true,
    allowedHosts: ['skadi.pantheon.internal'],
  },
});
const address = server.httpServer.address();
if (!address || typeof address === 'string') throw new Error('Missing preview address');
console.log(`SKADI_PWA_READY http://skadi.pantheon.internal:${address.port} ${process.pid}`);
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () => server.httpServer.close(() => process.exit(0)));
