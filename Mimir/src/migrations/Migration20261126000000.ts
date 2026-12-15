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
