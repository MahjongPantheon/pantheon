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

import { mimirServer } from '../../mimir.js';
import type { Repository } from '../../services/Repository.js';

function fixture(personId: number | null = 7, authToken: string | null = 'valid') {
  const execute = vi.fn().mockResolvedValue([{ year: 2023, events: 0, undatedEvents: 2 }]);
  const frey = {
    QuickAuthorize: vi.fn().mockResolvedValue({ authSuccess: true }),
    GetSuperadminFlag: vi.fn().mockResolvedValue({ isAdmin: true }),
  };
  const repository = {
    meta: { personId, authToken, isInternalQuery: false },
    em: { execute },
    frey,
  } as unknown as Repository;
  return { execute, frey, context: { repository } };
}

it.each([
  [null, 'valid'],
  [7, null],
  [7, ''],
] as const)('rejects missing credentials %s / %s before reading report data', async (id, token) => {
  const f = fixture(id, token);
  await expect(
    mimirServer.GetAnnualGameReport({ startYear: 2023, endYear: 2025 }, f.context)
  ).rejects.toMatchObject({ code: 'permission_denied' });
  expect(f.execute).not.toHaveBeenCalled();
  expect(f.frey.GetSuperadminFlag).not.toHaveBeenCalled();
});

it('rejects spoofed superadmin identities and authenticated ordinary administrators', async () => {
  const f = fixture();
  f.frey.QuickAuthorize.mockResolvedValueOnce({ authSuccess: false });
  await expect(
    mimirServer.GetAnnualGameReport({ startYear: 2023, endYear: 2025 }, f.context)
  ).rejects.toMatchObject({ code: 'permission_denied' });
  expect(f.frey.GetSuperadminFlag).not.toHaveBeenCalled();
  f.frey.GetSuperadminFlag.mockResolvedValueOnce({ isAdmin: false });
  await expect(
    mimirServer.GetAnnualGameReport({ startYear: 2023, endYear: 2025 }, f.context)
  ).rejects.toMatchObject({ code: 'permission_denied' });
  expect(f.execute).not.toHaveBeenCalled();
});

it.each([
  [1999, 2000],
  [2025, 2024],
  [2000, 2010],
  [2023.5, 2025],
  [2023, new Date().getUTCFullYear() + 1],
])('rejects invalid year range %s–%s without querying the database', async (startYear, endYear) => {
  const f = fixture();
  await expect(
    mimirServer.GetAnnualGameReport({ startYear, endYear }, f.context)
  ).rejects.toMatchObject({ code: 'invalid_argument' });
  expect(f.execute).not.toHaveBeenCalled();
});

it('uses one bounded aggregation statement and keeps query metadata out of the annual rows', async () => {
  const f = fixture();
  const result = await mimirServer.GetAnnualGameReport(
    { startYear: 2023, endYear: 2023 },
    f.context
  );
  expect(result).toEqual({
    years: [{ year: 2023, events: 0 }],
    undatedEvents: 2,
    generatedAt: expect.any(String),
  });
  expect(f.execute).toHaveBeenCalledOnce();
  expect(f.frey.QuickAuthorize).toHaveBeenCalledWith({ personId: 7, authToken: 'valid' });
});

it('cuts the current year off at generation time instead of including future-dated records', async () => {
  const f = fixture();
  const currentYear = new Date().getUTCFullYear();
  const result = await mimirServer.GetAnnualGameReport(
    { startYear: currentYear, endYear: currentYear },
    f.context
  );
  const parameters = f.execute.mock.calls[0][1];
  expect(parameters.filter((value: unknown) => value === result.generatedAt)).toHaveLength(3);
});
