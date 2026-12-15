import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { useForm } from '@mantine/form';
import { EventData, RulesetConfig } from 'tsclients/proto/atoms.pb';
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
