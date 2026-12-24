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

import { Middleware } from 'twirpscript';
import { Context } from '../context';
import { IncomingMessage } from 'http';
import { env } from '../helpers/env';
import { createMetricsExporter } from '../../../Common/metricsExporter';

export function metrics(): Middleware<Context, IncomingMessage> {
  const exporter = createMetricsExporter();
  return async (req, ctx, next) => {
    const time = performance.now();
    const result = await next();
    const duration = performance.now() - time;
    exporter.record(env.huginUrl + '/addMetric', {
      m: 'method_exec_duration_' + req.url?.replace('/v2/common.Frey/', ''),
      v: duration,
      s: 'frey',
    });
    return result;
  };
}
