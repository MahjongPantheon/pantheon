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

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider, Tabs } from '@mantine/core';
import { TabsList } from './TabsList';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  Event,
  EventType,
  GameConfig,
  TurnDuration,
  UmaType,
  WindShuffleMode,
} from 'tsclients/proto/atoms.pb';
import { YakuId } from '../../helpers/yaku';
import { I18nService } from '../../services/i18n';
import { LocalSettings } from './LocalSettings';
import { OnlineSettings } from './OnlineSettings';
import { TournamentSettings } from './TournamentSettings';
import { RulesetSettings } from './RulesetSettings';
import { YakuSettings } from './YakuSettings';

const i18n = { _t: (text: string) => text } as I18nService;
const event = Event.decode(
  Event.encode({
    title: 'Test event',
    description: 'Description',
    type: EventType.EVENT_TYPE_ONLINE,
    isListed: true,
    allowManualAddReplay: true,
  })
);
const config = GameConfig.decode(
  GameConfig.encode({
    timezone: 'Europe/Moscow',
    lobbyId: 123,
    isTeam: true,
    isPrescripted: true,
    windShuffleMode: WindShuffleMode.WIND_SHUFFLE_MODE_BALANCED,
    rulesetConfig: {
      startPoints: 30000,
      maxPenalty: 20000,
      minPenalty: 100,
      penaltyStep: 500,
      playAdditionalRounds: true,
      goalPoints: 35000,
      honbaValuePerPlayer: 100,
      withYakitori: true,
      yakitoriPenalty: 1000,
      umaType: UmaType.UMA_TYPE_UMA_SIMPLE,
      uma: { place1: 15000 },
      allowedYaku: [YakuId.EAST_SEAT_WIND],
      yakuWithPao: [],
      doubleYakuman: [],
    },
  })
);
beforeEach(() => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'true');
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
  });
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  vi.unstubAllGlobals();
});
const tree = () => (
  <MantineProvider env='test'>
    <LocalSettings config={config} i18n={i18n} />
    <OnlineSettings event={event} config={config} i18n={i18n} />
    <TournamentSettings config={config} i18n={i18n} />
    <RulesetSettings config={config} i18n={i18n} />
    <YakuSettings config={config} i18n={i18n} />
  </MantineProvider>
);

it('displays current event settings and keeps every control read-only', () => {
  const { container } = render(tree());
  expect(screen.getByLabelText<HTMLInputElement>('Honba Value').value).toBe('100');
  expect(screen.getByLabelText<HTMLInputElement>('Max arbitrary penalty score').value).toBe(
    '20000'
  );
  expect(screen.getByLabelText<HTMLInputElement>('Step of arbitrary penalty scores').value).toBe(
    '500'
  );
  expect(screen.getByLabelText<HTMLInputElement>('Allow adding of replays manually').checked).toBe(
    true
  );
  expect(screen.getByLabelText<HTMLInputElement>('Balanced wind shuffle').checked).toBe(true);
  expect(screen.getByLabelText('Prescripted wind shuffle')).toBeTruthy();
  for (const input of container.querySelectorAll('input, textarea')) {
    expect((input as HTMLInputElement).readOnly).toBe(true);
  }
  const manualReplay = screen.getByLabelText<HTMLInputElement>('Allow adding of replays manually');
  fireEvent.click(manualReplay);
  expect(manualReplay.checked).toBe(true);
  fireEvent.click(screen.getByLabelText('Random wind shuffle'));
  expect(screen.getByLabelText<HTMLInputElement>('Balanced wind shuffle').checked).toBe(true);
});

it('matches yakuhai modes, preserving mixed seat/round wind values', () => {
  const { rerender } = render(
    <MantineProvider env='test'>
      <YakuSettings config={config} i18n={i18n} />
    </MantineProvider>
  );
  expect(screen.getByLabelText('East wind').getAttribute('aria-checked')).toBe('mixed');
  expect(screen.queryByLabelText('Yakuhai x1')).toBeNull();
  const aggregated = {
    ...config,
    rulesetConfig: {
      ...config.rulesetConfig,
      useAggregatedYakuhai: true,
      allowedYaku: [YakuId.YAKUHAI1],
    },
  };
  rerender(
    <MantineProvider env='test'>
      <YakuSettings config={aggregated} i18n={i18n} />
    </MantineProvider>
  );
  expect(screen.queryByLabelText('East wind')).toBeNull();
  expect(screen.getByLabelText<HTMLInputElement>('Yakuhai x1').checked).toBe(true);
});

it('hides conditional settings and renders on the server', () => {
  const hidden = {
    ...config,
    isPrescripted: false,
    rulesetConfig: {
      ...config.rulesetConfig,
      playAdditionalRounds: false,
      withYakitori: false,
      extraChomboPayments: true,
    },
  };
  render(
    <MantineProvider env='test'>
      <RulesetSettings config={hidden} i18n={i18n} />
      <TournamentSettings config={hidden} i18n={i18n} />
    </MantineProvider>
  );
  for (const label of [
    'Goal score',
    'Yakitori penalty',
    'Amount of chombo penalty',
    'Prescripted wind shuffle',
  ])
    expect(screen.queryByLabelText(label)).toBeNull();
  expect(renderToString(tree())).toContain('Max arbitrary penalty score');
});

it.each([false, true])(
  'shows sanma chombo payments only when used (extra payments: %s)',
  (extraChomboPayments) => {
    render(
      <MantineProvider env='test'>
        <RulesetSettings
          config={{
            ...config,
            rulesetConfig: {
              ...config.rulesetConfig,
              withSanma: true,
              extraChomboPayments,
              sanmaChomboPayments: 4000,
            },
          }}
          i18n={i18n}
        />
      </MantineProvider>
    );
    const paymentInput = screen.queryByLabelText<HTMLInputElement>('Chombo payments (sanma)');
    if (extraChomboPayments) {
      expect(paymentInput?.value).toBe('4000');
      expect(paymentInput?.readOnly).toBe(true);
    } else {
      expect(paymentInput).toBeNull();
    }
  }
);

it.each([
  [false, false, 'Disabled'],
  [false, true, 'Disabled'],
  [true, false, 'All'],
  [true, true, 'All except triple ron'],
] as const)(
  'displays abortive draw policy (%s, %s) in browser and SSR',
  (withAbortives, allowTripleRonWithAbortives, label) => {
    const component = (
      <MantineProvider env='test'>
        <RulesetSettings
          config={{
            ...config,
            rulesetConfig: {
              ...config.rulesetConfig,
              withAbortives,
              allowTripleRonWithAbortives,
            },
          }}
          i18n={i18n}
        />
      </MantineProvider>
    );
    render(component);
    const input = screen.getByLabelText<HTMLInputElement>('Abortive draws');
    expect(input.value).toBe(label);
    expect(input.readOnly).toBe(true);
    expect(renderToString(component)).toContain(`value="${label}"`);
  }
);

it('previews exactly the Pantheon game choices and renders them on the server', () => {
  const customized = {
    ...config,
    rulesetConfig: {
      ...config.rulesetConfig,
      startPoints: 40000,
      withAkadora: false,
      withKazoe: true,
      withKuitan: true,
      turnDuration: TurnDuration.TURN_DURATION_60_20,
      delayedKanDora: true,
    },
  };
  const content = (
    <MantineProvider env='test'>
      <OnlineSettings
        event={{ ...event, type: EventType.EVENT_TYPE_PANTHEON }}
        config={customized}
        i18n={i18n}
      />
    </MantineProvider>
  );
  const { container } = render(content);
  expect(screen.getByLabelText<HTMLInputElement>('Initial points').value).toBe('40000');
  expect(screen.getByLabelText<HTMLInputElement>('Akadora').checked).toBe(false);
  expect(screen.getByLabelText<HTMLInputElement>('Kazoe yakuman').checked).toBe(true);
  expect(screen.getByLabelText<HTMLInputElement>('Turn duration').value).toBe('60+20');
  expect(screen.getByLabelText<HTMLInputElement>('Delayed kan-dora reveal').checked).toBe(true);
  expect(screen.queryByLabelText('Lobby ID')).toBeNull();
  expect(screen.queryByLabelText('Chips value')).toBeNull();
  expect(container.querySelectorAll('input[type="checkbox"]')).toHaveLength(9);
  for (const field of container.querySelectorAll('input')) expect(field.readOnly).toBe(true);
  expect(renderToString(content)).toContain('60+20');
});

it('keeps the legacy read-only form while disabled and updates on late configuration', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
  const content = (
    <MantineProvider env='test'>
      <OnlineSettings
        config={config}
        event={{ ...event, type: EventType.EVENT_TYPE_PANTHEON }}
        i18n={i18n}
      />
    </MantineProvider>
  );
  render(content);
  expect(screen.getByLabelText<HTMLInputElement>('Lobby ID').value).toBe('123');
  expect(screen.queryByLabelText('Tonpuusen')).toBeNull();
  expect(renderToString(content)).toContain('Lobby ID');
  expect(renderToString(content)).not.toContain('Tonpuusen');
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'true');
  fireEvent(window, new window.Event('pantheon:environment'));
  expect(screen.getByLabelText('Tonpuusen')).toBeTruthy();
  expect(screen.queryByLabelText('Lobby ID')).toBeNull();
  expect(renderToString(content)).toContain('Tonpuusen');
});

it('retains the legacy online tabs for existing add-on events while disabled', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
  const content = (
    <MantineProvider env='test'>
      <Tabs defaultValue='ruleset_tuning'>
        <Tabs.List>
          <TabsList eventType={EventType.EVENT_TYPE_PANTHEON} i18n={i18n} />
        </Tabs.List>
      </Tabs>
    </MantineProvider>
  );
  render(content);
  expect(screen.getByRole('tab', { name: 'Ruleset details' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Online event settings' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Yaku settings' })).toBeTruthy();
  expect(renderToString(content)).toContain('Ruleset details');
});

it.each([false, true])(
  'preserves every existing tab and gates only add-on tabs with flag %s',
  (enabled) => {
    vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', String(enabled));
    for (const [type, label] of [
      [EventType.EVENT_TYPE_LOCAL, 'Local event settings'],
      [EventType.EVENT_TYPE_TOURNAMENT, 'Tournament settings'],
      [EventType.EVENT_TYPE_ONLINE, 'Online event settings'],
      [EventType.EVENT_TYPE_PANTHEON, 'Online event settings'],
      [EventType.EVENT_TYPE_ONLINE_TOURNAMENT, 'Online event settings'],
    ] as const) {
      const { unmount } = render(
        <MantineProvider env='test'>
          <Tabs defaultValue='ruleset_tuning'>
            <Tabs.List>
              <TabsList eventType={type} i18n={i18n} />
            </Tabs.List>
          </Tabs>
        </MantineProvider>
      );
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
      const optional =
        enabled &&
        (type === EventType.EVENT_TYPE_PANTHEON || type === EventType.EVENT_TYPE_ONLINE_TOURNAMENT);
      expect(screen.queryAllByRole('tab', { name: 'Ruleset details' })).toHaveLength(
        optional ? 0 : 1
      );
      expect(screen.queryAllByRole('tab', { name: 'Yaku settings' })).toHaveLength(
        optional ? 0 : 1
      );
      unmount();
    }
  }
);
