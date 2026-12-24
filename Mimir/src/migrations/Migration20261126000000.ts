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

import { Migration } from '@mikro-orm/migrations';

export class Migration20261126000000 extends Migration {
  override async up(): Promise<void> {
    // These options did not exist before; do not overwrite an explicit false.
    this.addSql(`
      update "event" set "ruleset_config" = jsonb_set(
        "ruleset_config", '{rules}',
        '{"withAkadora":true,"turnDuration":"TURN_DURATION_20_5"}'::jsonb ||
          ("ruleset_config" #> '{rules}')
      ) where jsonb_typeof("ruleset_config" #> '{rules}') = 'object';
    `);
  }
}
