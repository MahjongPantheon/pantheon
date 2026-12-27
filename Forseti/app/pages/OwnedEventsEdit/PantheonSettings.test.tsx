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
import { EventData, EventType, RulesetConfig } from 'tsclients/proto/atoms.pb';
import { PantheonSettings } from './PantheonSettings';
import type { FormFields, FormHandle } from './types';
import type { I18nService } from '../../services/i18n';

let form: FormHandle;
let root: Root;
let container: HTMLDivElement;
const i18n = { _t: (text: string) => text } as I18nService;
function Fixture() {
  form = useForm<FormFields>({
    mode: 'uncontrolled',
    cascadeUpdates: true,
    initialValues: {
      event: EventData.initialize(),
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
      <PantheonSettings form={form} i18n={i18n} />
    </MantineProvider>
  );
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Fixture />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const checkbox = (name: string) =>
  container.querySelector<HTMLInputElement>(`[data-testid="forseti-pantheon-${name}"]`)!;
it('preserves immediate reveal for old events and saves either kan-dora timing', () => {
  expect(checkbox('delayed-kan-dora').checked).toBe(false);
  act(() => checkbox('delayed-kan-dora').click());
  expect(form.getValues().ruleset.delayedKanDora).toBe(true);
  act(() => checkbox('delayed-kan-dora').click());
  expect(form.getValues().ruleset.delayedKanDora).toBe(false);
  act(() => form.setFieldValue('ruleset.delayedKanDora', true));
  expect(checkbox('delayed-kan-dora').checked).toBe(true);
  act(() => form.reset());
  expect(checkbox('delayed-kan-dora').checked).toBe(false);
});
it('enables both aids for older events and saves each control independently', () => {
  expect(checkbox('dora-highlights').checked).toBe(true);
  expect(checkbox('wait-popups').checked).toBe(true);
  act(() => checkbox('dora-highlights').click());
  expect(form.getValues().ruleset.disableDoraHighlights).toBe(true);
  expect(checkbox('dora-highlights').checked).toBe(false);
  expect(checkbox('wait-popups').checked).toBe(true);
  act(() => checkbox('wait-popups').click());
  expect(form.getValues().ruleset.disableWaitPopups).toBe(true);
  act(() => checkbox('dora-highlights').click());
  expect(form.getValues().ruleset.disableDoraHighlights).toBe(false);
  expect(checkbox('wait-popups').checked).toBe(false);
});
it('loads saved disabled choices and restores defaults on reset', () => {
  act(() =>
    form.setValues({
      ruleset: {
        ...form.getValues().ruleset,
        disableDoraHighlights: true,
        disableWaitPopups: true,
      },
    })
  );
  expect(checkbox('dora-highlights').checked).toBe(false);
  expect(checkbox('wait-popups').checked).toBe(false);
  act(() => form.reset());
  expect(checkbox('dora-highlights').checked).toBe(true);
  expect(checkbox('wait-popups').checked).toBe(true);
});

it('offers free participation only for tournaments', () => {
  expect(checkbox('free-participation')).toBeNull();
  act(() => form.setFieldValue('event.type', EventType.EVENT_TYPE_ONLINE_TOURNAMENT));
  expect(checkbox('free-participation').checked).toBe(false);
  act(() => checkbox('free-participation').click());
  expect(form.getValues().event.freeParticipation).toBe(true);
});
