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

import { TwirpError, type Middleware } from 'twirpscript';
import { authenticateCaller } from '../helpers/authentication.js';
import { Context } from '../context.js';
import { IncomingMessage } from 'http';
import { Repository } from '../services/Repository.js';
import { MikroORM } from '@mikro-orm/postgresql';

export function injectRepository(orm: MikroORM): Middleware<Context, IncomingMessage> {
  return async (req, ctx, next) => {
    ctx.repository = Repository.instance(req.headers, orm);
    if (process.env.TEST) {
      ctx.repository.mockCache();
      ctx.repository.mockFrey();
      ctx.repository.mockSkirnir();
    }
    // Authenticate any claimed identity before models can use it, including player-only actions.
    if (
      (ctx.repository.meta.personId || ctx.repository.meta.authToken) &&
      !(await authenticateCaller(ctx.repository))
    ) {
      throw new TwirpError({ code: 'unauthenticated', msg: 'Authentication required' });
    }
    await ctx.repository.cache.connect();
    return next();
  };
}
