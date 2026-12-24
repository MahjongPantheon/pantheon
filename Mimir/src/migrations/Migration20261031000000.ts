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

export class Migration20261031000000 extends Migration {
  override async up(): Promise<void> {
    // Preserve enabled timed chombo handling while retiring the old setting.
    this.addSql(`
      update "event"
      set "ruleset_config" = jsonb_set(
        "ruleset_config", '{rules}',
        (("ruleset_config" #> '{rules}') - 'chomboEndsGame') ||
        jsonb_build_object('chomboCountsAsHand',
          coalesce(("ruleset_config" #>> '{rules,chomboCountsAsHand}')::boolean, false) or
          coalesce(("ruleset_config" #>> '{rules,chomboEndsGame}')::boolean, false)
        )
      )
      where jsonb_typeof("ruleset_config" #> '{rules}') = 'object';
    `);
  }
}
