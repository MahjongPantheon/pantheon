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

import { Group, Paper, Stack, Text } from '@mantine/core';
import { SessionStatus, type TableState } from 'tsclients/proto/atoms.pb';
import { useI18n } from '../../hooks/i18n';
import { formatRoundIndex } from '../../helpers/lastRound';

/** Read-only progress for Njord-owned sessions. */
export function OnlineSessions({ tables }: { tables: TableState[] }) {
  const i18n = useI18n();
  const unfinished = tables
    .filter((table) =>
      [
        SessionStatus.SESSION_STATUS_PLANNED,
        SessionStatus.SESSION_STATUS_INPROGRESS,
        SessionStatus.SESSION_STATUS_PREFINISHED,
      ].some((status) => status === table.status)
    )
    .sort((a, b) => (a.tableIndex ?? 0) - (b.tableIndex ?? 0));
  return (
    <Stack data-testid='forseti-online-sessions'>
      <Text fw='bold'>{i18n._t('Unfinished sessions: %1', [unfinished.length])}</Text>
      {unfinished.map((table) => (
        <Paper
          key={table.sessionHash}
          withBorder
          p='sm'
          data-testid={`forseti-online-session-${table.sessionHash}`}
        >
          <Group justify='space-between'>
            <Text fw='bold'>{i18n._t('Table # %1', [table.tableIndex ?? '?'])}</Text>
            <Text>
              {i18n._t('Current round')}: {formatRoundIndex(table.currentRoundIndex)} ·{' '}
              {i18n._t('Honba: %1', [table.currentHonbaCount ?? 0])}
            </Text>
          </Group>
          <Text size='sm'>{table.players.map((player) => player.title).join(' · ')}</Text>
        </Paper>
      ))}
    </Stack>
  );
}
