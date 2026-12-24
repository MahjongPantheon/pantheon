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

export class Migration20261116000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      update "event"
      set "ruleset_config" = jsonb_set(
        "ruleset_config", '{rules}',
        (("ruleset_config" #> '{rules}') - 'honbaValue') ||
        jsonb_build_object('honbaValuePerPlayer',
          case
            when "ruleset_config" #> '{rules,honbaValuePerPlayer}' is not null
              then ("ruleset_config" #>> '{rules,honbaValuePerPlayer}')::numeric
            when "ruleset_config" #> '{rules,honbaValue}' is null then 100
            when coalesce(("ruleset_config" #>> '{rules,withSanma}')::boolean, false)
              and ("ruleset_config" #>> '{rules,honbaValue}')::numeric = 300 then 100
            else round(("ruleset_config" #>> '{rules,honbaValue}')::numeric /
              case when coalesce(("ruleset_config" #>> '{rules,withSanma}')::boolean, false)
                then 2 else 3 end)
          end
        )
      )
      where jsonb_typeof("ruleset_config" #> '{rules}') = 'object';
    `);
  }
}
