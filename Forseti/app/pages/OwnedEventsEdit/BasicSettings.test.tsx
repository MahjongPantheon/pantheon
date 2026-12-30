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
import { createRoot, Root } from 'react-dom/client';
import { MantineProvider, Tabs } from '@mantine/core';
import { useForm } from '@mantine/form';
import { EventData, EventType, RulesetConfig, PlatformType } from 'tsclients/proto/atoms.pb';
import { TabsList } from './TabsList';
import { BasicSettings } from './BasicSettings';
import { YakuSettings } from './YakuSettings';
import { FormFields, FormHandle } from './types';
import { I18nService } from '../../services/i18n';

let currentForm: FormHandle;
const renderPage = vi.fn();

const i18n = { _t: (text: string) => text } as I18nService;
const pantheonPreset = RulesetConfig.initialize({
  startPoints: 25000,
  withKazoe: true,
  withKuitan: true,
  withAkadora: true,
});
const sanmaPreset = RulesetConfig.initialize({ withSanma: true, startPoints: 35000 });

function Fixture({
  newEvent = true,
  aggregated = false,
  type = EventType.EVENT_TYPE_LOCAL,
}: {
  newEvent?: boolean;
  aggregated?: boolean;
  type?: EventType;
}) {
  renderPage();
  const form = useForm<FormFields>({
    mode: 'uncontrolled',
    cascadeUpdates: true,
    initialValues: {
      event: EventData.initialize({ type }),
      ruleset: {
        ...RulesetConfig.initialize({ useAggregatedYakuhai: aggregated }),
        allowedYaku: {},
        yakuWithPao: {},
        doubleYakuman: {},
      },
    },
  });
  currentForm = form;
  return (
    <MantineProvider env='test'>
      <Tabs defaultValue='basic'>
        <Tabs.List>
          <TabsList form={form} i18n={i18n} />
        </Tabs.List>
      </Tabs>
      <BasicSettings
        form={form}
        i18n={i18n}
        newEvent={newEvent}
        rulesets={[
          { value: 'ema', label: 'EMA', rules: RulesetConfig.initialize() },
          { value: 'sanma', label: 'Sanma', rules: sanmaPreset },
          { value: 'pantheon', label: 'Pantheon online game', rules: pantheonPreset },
        ]}
        timezones={[]}
        setFormValues={(event, ruleset) =>
          form.setValues({
            event,
            ruleset: { ...ruleset, allowedYaku: {}, yakuWithPao: {}, doubleYakuman: {} },
          })
        }
      />
      <YakuSettings form={form} i18n={i18n} />
    </MantineProvider>
  );
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'true');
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
});
afterEach(() => {
  vi.unstubAllEnvs();
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function aggregationCheckbox() {
  return container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-event-settings-yakuhai-aggregated"]'
  )!;
}

function selectType(type: EventType) {
  act(() =>
    container
      .querySelector<HTMLInputElement>(`[data-testid="forseti-event-settings-event-type-${type}"]`)!
      .click()
  );
}

it('defaults new local events to separate yakuhai', () => {
  act(() => root.render(<Fixture />));
  expect(aggregationCheckbox().checked).toBe(false);
});

it('updates the yakuhai checkbox each time the new event type changes', () => {
  act(() => root.render(<Fixture />));
  for (const type of [
    EventType.EVENT_TYPE_TOURNAMENT,
    EventType.EVENT_TYPE_ONLINE,
    EventType.EVENT_TYPE_TOURNAMENT,
    EventType.EVENT_TYPE_LOCAL,
  ]) {
    selectType(type);
    expect(aggregationCheckbox().checked).toBe(type === EventType.EVENT_TYPE_TOURNAMENT);
  }
});

it('allows a manual choice until another event type is selected', () => {
  act(() => root.render(<Fixture />));
  selectType(EventType.EVENT_TYPE_TOURNAMENT);
  act(() => aggregationCheckbox().click());
  expect(aggregationCheckbox().checked).toBe(false);
  selectType(EventType.EVENT_TYPE_LOCAL);
  act(() => aggregationCheckbox().click());
  expect(aggregationCheckbox().checked).toBe(true);
  selectType(EventType.EVENT_TYPE_ONLINE);
  expect(aggregationCheckbox().checked).toBe(false);
});

it('preserves the saved yakuhai mode when editing a tournament', () => {
  act(() => root.render(<Fixture newEvent={false} type={EventType.EVENT_TYPE_TOURNAMENT} />));
  expect(aggregationCheckbox().checked).toBe(false);
  expect(container.querySelector('[data-testid^="forseti-event-settings-event-type-"]')).toBeNull();
});

it('preserves a copied local event mode until its type changes', () => {
  act(() => root.render(<Fixture aggregated />));
  expect(aggregationCheckbox().checked).toBe(true);
  selectType(EventType.EVENT_TYPE_ONLINE);
  expect(aggregationCheckbox().checked).toBe(false);
});

function typeValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('keeps current text values for submission without rerendering the page on every keystroke', () => {
  act(() => root.render(<Fixture />));
  const title = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-event-settings-basic-settings-event-title"]'
  )!;
  const description = container.querySelector<HTMLTextAreaElement>(
    '[data-testid="forseti-event-settings-basic-settings-event-description"]'
  )!;
  // Each field can rerender once as its dirty status changes.
  typeValue(title, 'Test event');
  typeValue(description, 'First line');
  renderPage.mockClear();
  for (const suffix of ['a', 'ab', 'abc']) {
    typeValue(title, `Test event ${suffix}`);
    typeValue(description, `First line\n${suffix}`);
  }
  expect(renderPage).not.toHaveBeenCalled();
  const submit = vi.fn();
  act(() => currentForm.onSubmit(submit)());
  expect(submit.mock.calls[0][0].event).toMatchObject({
    title: 'Test event abc',
    description: 'First line\nabc',
  });
});

it('updates uncontrolled fields when loading data and preserves edits across unrelated updates', () => {
  act(() => root.render(<Fixture />));
  act(() =>
    currentForm.setValues({
      event: {
        ...currentForm.getValues().event,
        title: 'Loaded event',
        description: 'Loaded description',
        isListed: true,
      },
    })
  );
  const title = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-event-settings-basic-settings-event-title"]'
  )!;
  expect(title.value).toBe('Loaded event');
  expect(container.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe(
    'Loaded description'
  );
  typeValue(title, 'Edited event');
  selectType(EventType.EVENT_TYPE_TOURNAMENT);
  expect(title.value).toBe('Edited event');
  act(() => currentForm.setFieldValue('event.title', 'Programmatic update'));
  expect(
    container.querySelector<HTMLInputElement>(
      '[data-testid="forseti-event-settings-basic-settings-event-title"]'
    )!.value
  ).toBe('Programmatic update');
});

it.each([EventType.EVENT_TYPE_PANTHEON, EventType.EVENT_TYPE_ONLINE_TOURNAMENT])(
  'loads Pantheon defaults, hides unsupported tabs and returns to external online settings (%s)',
  (eventType) => {
    act(() => root.render(<Fixture />));
    selectType(eventType);
    expect(currentForm.getValues().event).toMatchObject({
      type: eventType,
      platformId: PlatformType.PLATFORM_TYPE_PANTHEON,
      lobbyId: 0,
      allowManualAddReplay: false,
    });
    expect(currentForm.getValues().ruleset).toMatchObject({
      startPoints: 25000,
      withKazoe: true,
      withKuitan: true,
      withAkadora: true,
    });
    expect(
      container.querySelector('[data-testid="forseti-event-settings-basic-settings-event-ruleset"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-testid="forseti-event-settings-tab-ruleset"]')
    ).toBeNull();
    expect(container.querySelector('[data-testid="forseti-event-settings-tab-yaku"]')).toBeNull();
    expect(
      container.querySelector('[data-testid="forseti-event-settings-tab-online"]')
    ).not.toBeNull();
    selectType(EventType.EVENT_TYPE_ONLINE);
    expect(currentForm.getValues().event.platformId).toBe(PlatformType.PLATFORM_TYPE_TENHOUNET);
    expect(
      container.querySelector('[data-testid="forseti-event-settings-tab-ruleset"]')
    ).not.toBeNull();
  }
);

it('keeps the legacy event choices while off and adds new choices after configuration arrives', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
  act(() => root.render(<Fixture />));
  const choices = () =>
    [...container.querySelectorAll('input[type="radio"]')].map(
      (input) => (input as HTMLInputElement).value
    );
  expect(choices()).toEqual([
    EventType.EVENT_TYPE_LOCAL,
    EventType.EVENT_TYPE_ONLINE,
    EventType.EVENT_TYPE_TOURNAMENT,
  ]);
  expect(
    container.querySelector('[data-testid="forseti-event-settings-tab-ruleset"]')
  ).not.toBeNull();
  act(() => {
    vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'true');
    window.dispatchEvent(new Event('pantheon:environment'));
  });
  expect(choices()).toContain(EventType.EVENT_TYPE_PANTHEON);
  expect(choices()).toContain(EventType.EVENT_TYPE_ONLINE_TOURNAMENT);
  expect(currentForm.getValues().event.type).toBe(EventType.EVENT_TYPE_LOCAL);
});

it('shows existing add-on events with the legacy online presentation when off', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
  act(() => root.render(<Fixture newEvent={false} type={EventType.EVENT_TYPE_PANTHEON} />));
  expect(container.textContent).toContain('Type: Ongoing rating on an external online platform');
  expect(
    container.querySelector('[data-testid="forseti-event-settings-tab-online"]')
  ).not.toBeNull();
  expect(
    container.querySelector('[data-testid="forseti-event-settings-tab-ruleset"]')
  ).not.toBeNull();
  expect(container.querySelector('[data-testid="forseti-event-settings-tab-yaku"]')).not.toBeNull();
});

it('drops sanma and its preset when the event becomes an external online one', () => {
  act(() => root.render(<Fixture />));
  const presets = () => {
    const select = container.querySelector<HTMLInputElement>(
      '[data-testid="forseti-event-settings-basic-settings-event-ruleset"]'
    )!;
    act(() => select.click());
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    return options.filter((option) => ['EMA', 'Sanma'].includes(option.textContent ?? ''));
  };
  act(() => presets()[1].click());
  expect(currentForm.getValues().ruleset.withSanma).toBe(true);
  selectType(EventType.EVENT_TYPE_TOURNAMENT);
  expect(currentForm.getValues().ruleset.withSanma).toBe(true);
  selectType(EventType.EVENT_TYPE_ONLINE);
  expect(currentForm.getValues().ruleset.withSanma).toBe(false);
  expect(presets().map((option) => option.textContent)).toEqual(['EMA']);
});

it('offers viewing of other tables for in-person events only', () => {
  act(() => root.render(<Fixture />));
  const checkbox = () =>
    container.querySelector(
      '[data-testid="forseti-event-settings-basic-settings-event-allow-view-other-tables"]'
    );
  expect(checkbox()).not.toBeNull();
  for (const type of [
    EventType.EVENT_TYPE_ONLINE,
    EventType.EVENT_TYPE_PANTHEON,
    EventType.EVENT_TYPE_ONLINE_TOURNAMENT,
  ]) {
    selectType(type);
    expect(checkbox()).toBeNull();
  }
  selectType(EventType.EVENT_TYPE_TOURNAMENT);
  expect(checkbox()).not.toBeNull();
});

it('turns late registration off when a club rating becomes an external online event', () => {
  act(() => root.render(<Fixture />));
  act(() => currentForm.setFieldValue('event.allowPlayerAppend', true));
  selectType(EventType.EVENT_TYPE_ONLINE);
  expect(currentForm.getValues().event.allowPlayerAppend).toBe(false);
});
