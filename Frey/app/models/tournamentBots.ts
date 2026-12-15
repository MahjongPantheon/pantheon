import type { Context } from '../context';
import { ActionNotAllowedError } from '../helpers/errors';

export async function getTournamentBotPlayers(context: Context) {
  if (!context.isInternalQuery) throw new ActionNotAllowedError('Internal query required');
  const rows = await context.db
    .selectFrom('tournament_bot')
    .select('person_id')
    .orderBy('slot')
    .execute();
  return { personIds: rows.map((row) => row.person_id) };
}
