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

import { createServer, IncomingMessage } from 'http';
import { createTwirpServer } from 'twirpscript';
import { createMimir } from 'tsclients/proto/mimir.pb.js';
import { mimirServer } from './mimir.js';
import { Context } from './context.js';
import { metrics } from './middleware/metrics.js';
import { injectRepository } from './middleware/injectRepository.js';
import { tournamentChanges } from './middleware/tournamentChanges.js';
import { TournamentChanges } from './services/TournamentChanges.js';
import { Repository } from './services/Repository.js';
import { EventEntity } from './entities/Event.entity.js';
import { PlatformType } from 'tsclients/proto/atoms.pb.js';

import { MikroORM, RequestContext, Options } from '@mikro-orm/postgresql';

export async function startServer(config: Options) {
  const orm = await MikroORM.init(config);
  const repository = Repository.instance({}, orm);
  // Recover a commit whose notification was interrupted by a previous process exiting.
  if (
    repository.config.pantheonAddonEnabled &&
    (await orm.em
      .fork()
      .count(EventEntity, { onlinePlatform: PlatformType.PLATFORM_TYPE_PANTHEON, syncStart: 1 }))
  )
    new TournamentChanges(repository.config).notifyEventually();

  const mimirHandler = [createMimir(mimirServer)];

  const app = createTwirpServer<Context, typeof mimirHandler, IncomingMessage>(mimirHandler, {
    debug: process.env.NODE_ENV !== 'production',
    prefix: '/v2',
  })
    .use((_req, _res, next) => {
      return RequestContext.create(orm.em, next);
    })
    .use(injectRepository(orm))
    .use(tournamentChanges())
    .use(metrics());

  app.on('requestReceived', (ctx) => {
    console.error({
      message: 'Request received',
      method: ctx.method?.name ?? 'Unknown',
    });
  });

  app.on('responseSent', (ctx) => {
    console.error({
      message: 'Response sent',
      method: ctx.method?.name ?? 'Unknown',
    });
  });

  app.on('error', (ctx, err) => {
    console.error({
      message: 'Request errored',
      method: ctx.method?.name ?? 'Unknown',
      err,
    });
  });

  const port = parseInt(process.env.PORT ?? '4001');
  const server = createServer(app);
  server.listen(port, () => {
    const address = server.address();
    console.log(`Server listening on port ${typeof address === 'object' ? address?.port : port}`);
  });
  return server;
}
