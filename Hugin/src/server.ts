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

import { createDb } from './db.js';
import { createApp } from './app.js';
import { loadGeo } from './geo.js';
import { Ingest } from './ingest.js';
import { createMetrics } from './metrics.js';

const db = createDb();
const metrics = await createMetrics();
const ingest = new Ingest(db, await loadGeo());
const server = createApp(db, ingest, metrics);
const port = Number(process.env.PORT ?? '4008');
server.listen(port, '127.0.0.1', () => console.log(`Hugin listening on port ${port}`));
let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    if (closing) return;
    closing = true;
    const stopped = new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    await ingest.close();
    await stopped;
    await Promise.all([metrics.close(), db.destroy()]);
  });
}
