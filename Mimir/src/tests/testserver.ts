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

import * as Mimir from 'tsclients/proto/mimir.pb.js';
import { mimirServer } from '../mimir.js';
import { createTwirpServer } from 'twirpscript';
import { Context } from '../context.js';
import { createServer, IncomingMessage } from 'http';
import { captureCoverage } from './captureCoverage';
import { injectRepository } from '../middleware/injectRepository.js';
import { SkirnirServiceMock } from '../services/SkirnirMock.js';
import { createWorkerRepository } from './workerRepository.js';
import { runJob } from '../../cron/runner.js';

import config from '../mikro-orm.config.js';
import { MikroORM, RequestContext } from '@mikro-orm/postgresql';

const orm = await MikroORM.init(config());
const mimirHandler = [Mimir.createMimir(mimirServer)];

const app = createTwirpServer<Context, typeof mimirHandler, IncomingMessage>(mimirHandler, {
  debug: process.env.NODE_ENV !== 'production',
  prefix: '/v2',
})
  .use((_req, _res, next) => {
    return RequestContext.create(orm.em, next);
  })
  .use(injectRepository(orm));

app.on('error', (ctx, err) => {
  console.error({
    message: 'Request errored',
    method: ctx.method?.name ?? 'Unknown',
    err,
  });
});

createServer(async (req, res) => {
  if (process.env.NODE_V8_COVERAGE && req.method === 'POST' && req.url === '/__test__/coverage') {
    await captureCoverage(process.env.NODE_V8_COVERAGE);
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method === 'POST' && req.url === '/__test__/cron/achievements') {
    try {
      await runJob(await createWorkerRepository(orm), 'achievements');
      res.writeHead(204);
      res.end();
    } catch (error) {
      console.error(error);
      res.writeHead(500);
      res.end('Achievements worker failed');
    }
    return;
  }
  if (req.method === 'POST' && req.url === '/__test__/cron/player-stats') {
    try {
      await runJob(await createWorkerRepository(orm), 'playerStats');
      res.writeHead(204);
      res.end();
    } catch (error) {
      console.error(error);
      res.writeHead(500);
      res.end('Player stats worker failed');
    }
    return;
  }
  if (req.method === 'GET' && req.url === '/__test__/skirnir/session-starting-soon') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(SkirnirServiceMock.sessionStartingSoonCalls));
    return;
  }
  if (req.method === 'GET' && req.url === '/__test__/skirnir/call-referee') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(SkirnirServiceMock.callRefereeCalls));
    return;
  }
  app(req, res);
}).listen(4301, () => {
  console.log(`Test server listening on port 4301`);
});
