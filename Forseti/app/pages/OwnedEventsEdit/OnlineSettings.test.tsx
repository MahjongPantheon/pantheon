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
import { MantineProvider } from '@mantine/core';
import { useForm } from '@mantine/form';
import { EventData, EventType, PlatformType, RulesetConfig } from 'tsclients/proto/atoms.pb';
import { OnlineSettings } from './OnlineSettings';
import { FormFields, FormHandle } from './types';
import { auth, authCtx, PrivilegesLevel } from '../../hooks/auth';
import { I18nService } from '../../services/i18n';
import { Storage } from '../../../../Common/storage';

const stored = new Map<string, string | number>();
const storage = new Storage();
storage.setStrategy({
  get: (key) => stored.get(key) ?? null,
  set: (key, _type, value) => {
    stored.set(key, value);
  },
  delete: (key) => {
    stored.delete(key);
  },
  clear: () => {
    stored.clear();
  },
});
const i18n = new I18nService(storage);

beforeAll(
  () =>
    new Promise<string>((resolve, reject) => {
      i18n.init(resolve, reject);
    })
);

let form: FormHandle;

function Fixture({
  platformId,
  privileges = PrivilegesLevel.SUPERADMIN,
}: {
  platformId: PlatformType;
  privileges?: PrivilegesLevel;
}) {
  form = useForm<FormFields>({
    initialValues: {
      event: EventData.initialize({ type: EventType.EVENT_TYPE_ONLINE, platformId }),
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
      <authCtx.Provider value={{ ...auth, privilegesLevel: privileges }}>
        <OnlineSettings form={form} i18n={i18n} />
      </authCtx.Provider>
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

const field = (name: string) =>
  container.querySelector<HTMLInputElement>(
    `[data-testid="forseti-event-settings-online-settings-event-${name}"]`
  );

it('offers Ronin as a platform to a superadmin', () => {
  act(() => root.render(<Fixture platformId={PlatformType.PLATFORM_TYPE_TENHOUNET} />));
  act(() => field('platform-id')!.click());
  const options = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent);
  expect(options).toContain('Ronin');
  expect(options).not.toContain('Pantheon (Skadi)');
});

it('shows only supported gameplay settings for Pantheon events', () => {
  act(() =>
    root.render(
      <Fixture
        platformId={PlatformType.PLATFORM_TYPE_PANTHEON}
        privileges={PrivilegesLevel.ADMIN}
      />
    )
  );
  expect(field('lobby-id')).toBeNull();
  expect(field('platform-id')).toBeNull();
  expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(10);
  const delay = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-pantheon-spectator-delay"]'
  )!;
  expect(delay).not.toBeNull();
  expect(container.textContent).toContain('Delay broadcasts by 0–900 seconds.');
  const red = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-pantheon-withAkadora"]'
  )!;
  act(() => red.click());
  expect(form.getValues().ruleset.withAkadora).toBe(true);
  const duration = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-pantheon-turn-duration"]'
  )!;
  act(() => duration.click());
  expect([...document.querySelectorAll('[role="option"]')].map((o) => o.textContent)).toEqual([
    '60+20',
    '30+10',
    '20+5',
    '10+3',
  ]);
  act(() => (document.querySelectorAll('[role="option"]')[0] as HTMLElement).click());
  expect(form.getValues().ruleset.turnDuration).toBe('TURN_DURATION_60_20');
});

it('keeps external lobby IDs numeric and restricts platform choices for ordinary organizers', () => {
  act(() =>
    root.render(
      <Fixture
        platformId={PlatformType.PLATFORM_TYPE_TENHOUNET}
        privileges={PrivilegesLevel.ADMIN}
      />
    )
  );
  expect(field('lobby-id')!.disabled).toBe(false);
  expect(field('lobby-id')!.value).toBe('0');
  act(() => field('platform-id')!.click());
  expect([...document.querySelectorAll('[role="option"]')].map((o) => o.textContent)).toEqual([
    'Tenhou.net',
  ]);
});

it('keeps the original non-superadmin online form when the add-on is off', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
  act(() =>
    root.render(
      <Fixture
        platformId={PlatformType.PLATFORM_TYPE_TENHOUNET}
        privileges={PrivilegesLevel.ADMIN}
      />
    )
  );
  expect(field('platform-id')).toBeNull();
  expect(field('lobby-id')?.type).toBe('text');
  expect(container.querySelector('[data-testid="forseti-pantheon-turn-duration"]')).toBeNull();
});

it('hides the lobby, expiration and chips settings while the platform is Ronin', () => {
  act(() => root.render(<Fixture platformId={PlatformType.PLATFORM_TYPE_TENHOUNET} />));
  const hiddenForRonin = () => [
    field('lobby-id'),
    ...['game-expiration-time', 'chips-value'].map((name) =>
      container.querySelector(
        `[data-testid="forseti-event-settings-online-settings-ruleset-${name}"]`
      )
    ),
  ];
  expect(hiddenForRonin()).not.toContain(null);
  act(() => form.setFieldValue('event.platformId', PlatformType.PLATFORM_TYPE_RONIN));
  expect(hiddenForRonin()).toEqual([null, null, null]);
  expect(field('allow-manual-add-replay')).not.toBeNull();
  act(() => form.setFieldValue('event.platformId', PlatformType.PLATFORM_TYPE_MAHJONGSOUL));
  expect(hiddenForRonin()).not.toContain(null);
});

it('offers late registration for external online events, off by default', () => {
  act(() => root.render(<Fixture platformId={PlatformType.PLATFORM_TYPE_RONIN} />));
  const checkbox = field('allow-player-append')!;
  expect(checkbox.checked).toBe(false);
  act(() => checkbox.click());
  expect(form.getValues().event.allowPlayerAppend).toBe(true);
  act(() => form.setFieldValue('event.platformId', PlatformType.PLATFORM_TYPE_PANTHEON));
  expect(field('allow-player-append')).toBeNull();
});

it('hides late registration for Little Sparrow events while the add-on is off', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
  act(() => root.render(<Fixture platformId={PlatformType.PLATFORM_TYPE_PANTHEON} />));
  expect(field('allow-manual-add-replay')).not.toBeNull();
  expect(field('allow-player-append')).toBeNull();
});
