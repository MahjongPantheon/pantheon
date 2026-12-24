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

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { SessionStatus, TableState, RegisteredPlayer } from 'tsclients/proto/atoms.pb';
import { OnlineSessions } from './OnlineSessions';

vi.mock('../../hooks/i18n', () => ({
  useI18n: () => ({
    _t: (text: string, values: unknown[] = []) =>
      text.replace(/%([1-9])/g, (_, i) => String(values[Number(i) - 1])),
  }),
}));

it('counts only unfinished sessions and displays their players, live round and honba', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try {
    const active = TableState.initialize({
      sessionHash: 'live',
      tableIndex: 2,
      status: SessionStatus.SESSION_STATUS_INPROGRESS,
      currentRoundIndex: 6,
      currentHonbaCount: 3,
      players: ['Ada', 'Bob', 'Cora', 'Dan'].map((title, i) =>
        RegisteredPlayer.initialize({ id: i + 1, title })
      ),
    });
    await act(async () =>
      root.render(
        <MantineProvider env='test'>
          <OnlineSessions
            tables={[
              active,
              TableState.initialize({
                sessionHash: 'done',
                status: SessionStatus.SESSION_STATUS_FINISHED,
              }),
            ]}
          />
        </MantineProvider>
      )
    );
    expect(container.textContent).toContain('Unfinished sessions: 1');
    expect(container.textContent).toContain('Table # 2');
    expect(container.textContent).toContain('南2');
    expect(container.textContent).toContain('Honba: 3');
    expect(container.textContent).toContain('Ada · Bob · Cora · Dan');
    expect(container.querySelector('[data-testid="forseti-online-session-done"]')).toBeNull();
    await act(async () =>
      root.render(
        <MantineProvider env='test'>
          <OnlineSessions tables={[]} />
        </MantineProvider>
      )
    );
    expect(container.querySelector('[data-testid="forseti-online-sessions"]')?.textContent).toBe(
      'Unfinished sessions: 0'
    );
    await act(async () =>
      root.render(
        <MantineProvider env='test'>
          <OnlineSessions
            tables={[
              TableState.initialize({
                sessionHash: 'pending',
                status: SessionStatus.SESSION_STATUS_PLANNED,
                currentRoundIndex: 1,
              }),
              TableState.initialize({
                sessionHash: 'approval',
                tableIndex: 3,
                status: SessionStatus.SESSION_STATUS_PREFINISHED,
                currentRoundIndex: 8,
              }),
              active,
              TableState.initialize({
                sessionHash: 'cancelled',
                status: SessionStatus.SESSION_STATUS_CANCELLED,
              }),
            ]}
          />
        </MantineProvider>
      )
    );
    expect(container.textContent).toContain('Unfinished sessions: 3');
    expect(container.textContent).toContain('Table # ?');
    expect(container.textContent).toContain('Honba: 0');
    expect(
      [...container.querySelectorAll('[data-testid^="forseti-online-session-"]')].map((row) =>
        row.getAttribute('data-testid')
      )
    ).toEqual([
      'forseti-online-session-pending',
      'forseti-online-session-live',
      'forseti-online-session-approval',
    ]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
