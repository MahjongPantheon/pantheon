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

import { ConfigService } from './Config.js';
import pino from 'pino';

export class LogService {
  protected _logger: pino.Logger;
  constructor(protected config: ConfigService) {
    if (config.logFacility === 'stdout') {
      this._logger = pino();
    } else {
      this._logger = pino(
        pino.destination({
          dest: config.logFacility,
          sync: false,
          append: true,
          mkdir: true,
        })
      );
    }
    this.info = this._logger.info.bind(this._logger);
    this.debug = this._logger.debug.bind(this._logger);
    this.warn = this._logger.warn.bind(this._logger);
    this.error = this._logger.error.bind(this._logger);
  }

  destroy() {
    this._logger.flush();
    this._logger.removeAllListeners();
  }

  info: pino.Logger['info'];
  debug: pino.Logger['debug'];
  warn: pino.Logger['warn'];
  error: pino.Logger['error'];
}
