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
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { useForm } from '@mantine/form';
import { EventData, RulesetConfig, TournamentPrize } from 'tsclients/proto/atoms.pb';
import { auth, authCtx, PrivilegesLevel } from '../../hooks/auth';
import type { I18nService } from '../../services/i18n';
import type { FormFields, FormHandle } from './types';
import { PrizeSettings } from './PrizeSettings';

let form: FormHandle;
let root: Root;
let container: HTMLDivElement;
const i18n = { _t: (text: string) => text } as I18nService;
function Fixture({ level }: { level: PrivilegesLevel }) {
  form = useForm<FormFields>({
    mode: 'uncontrolled',
    initialValues: {
      event: EventData.initialize({
        tournamentPrizes: { places: Array.from({ length: 3 }, () => TournamentPrize.initialize()) },
      }),
      ruleset: {
        ...RulesetConfig.initialize(),
        allowedYaku: {},
        yakuWithPao: {},
        doubleYakuman: {},
      },
    },
  });
  return (
    <MantineProvider env='test'>
      <authCtx.Provider value={{ ...auth, privilegesLevel: level }}>
        <PrizeSettings form={form} i18n={i18n} />
      </authCtx.Provider>
    </MantineProvider>
  );
}
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

it('offers independent resource amounts for all three places to superadmins', () => {
  act(() => root.render(<Fixture level={PrivilegesLevel.SUPERADMIN} />));
  expect(container.querySelectorAll('input')).toHaveLength(12);
  expect([...container.querySelectorAll('legend')].map((node) => node.textContent)).toEqual([
    '1st place',
    '2nd place',
    '3rd place',
  ]);
  for (const [place, key, amount] of [
    [1, 'silverTickets', 2],
    [2, 'coins', 500],
    [3, 'gems', 3],
  ] as const) {
    const input = container.querySelector<HTMLInputElement>(
      `[data-testid="forseti-tournament-prize-${place}-${key}"]`
    )!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        String(amount)
      );
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(form.getValues().event.tournamentPrizes?.places[place - 1][key]).toBe(amount);
  }
  expect(form.getValues().event.tournamentPrizes?.places[0].goldTickets).toBe(0);
});

it('hides prize editing from ordinary event administrators', () => {
  act(() => root.render(<Fixture level={PrivilegesLevel.ADMIN} />));
  expect(container.querySelector('input')).toBeNull();
});
