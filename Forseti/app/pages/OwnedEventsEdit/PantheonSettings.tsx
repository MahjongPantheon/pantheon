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

import * as React from 'react';
import { Checkbox, Select, Stack, TextInput } from '@mantine/core';
import { PrizeSettings } from './PrizeSettings';
import { EventType } from 'tsclients/proto/atoms.pb';
import { env } from '../../env';
import { NumberInput } from '../../components/NumberInput';
import { FormHandle } from './types';
import { turnDurations } from '../../../../Common/onlineRules';
import { I18nService } from '../../services/i18n';

export const PantheonSettings: React.FC<{
  form: FormHandle;
  i18n: I18nService;
  eventId?: number;
}> = ({ form, i18n, eventId }) => {
  const tournament = form.useWatchValue('event.type') === EventType.EVENT_TYPE_ONLINE_TOURNAMENT;
  return (
    <Stack>
      {tournament && (
        <Checkbox
          label={i18n._t('Free participation')}
          description={i18n._t(
            'All signed-in players can enter this lobby. Register the players currently online before generating seating.'
          )}
          data-testid='forseti-pantheon-free-participation'
          key={form.key('event.freeParticipation')}
          {...form.getInputProps('event.freeParticipation', { type: 'checkbox' })}
        />
      )}
      {tournament && eventId && env.urls.skadi && (
        <TextInput
          label={i18n._t('Tournament lobby link')}
          readOnly
          value={`${env.urls.skadi.replace(/\/$/, '')}/?lobby=${eventId}`}
          data-testid='forseti-pantheon-lobby-link'
        />
      )}
      {tournament && <PrizeSettings form={form} i18n={i18n} />}
      <NumberInput
        label={i18n._t('Spectator delay (seconds)')}
        description={i18n._t(
          'Delay broadcasts by 0–900 seconds. Changes apply to new games only. Default: 300 seconds.'
        )}
        min={0}
        max={900}
        step={60}
        data-testid='forseti-pantheon-spectator-delay'
        key={form.key('event.spectatorDelaySeconds')}
        {...form.getInputProps('event.spectatorDelaySeconds')}
      />
      <NumberInput
        label={i18n._t('Initial points')}
        min={100}
        step={100}
        data-testid='forseti-pantheon-start-points'
        key={form.key('ruleset.startPoints')}
        {...form.getInputProps('ruleset.startPoints')}
      />
      <Checkbox
        label={i18n._t('Tonpuusen')}
        description={i18n._t('Play East 1 to East 4 only.')}
        data-testid='forseti-pantheon-tonpuusen'
        key={form.key('ruleset.tonpuusen')}
        {...form.getInputProps('ruleset.tonpuusen', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Agariyame')}
        description={i18n._t(
          'End the session when the final dealer wins or is tenpai after a draw and is the sole score leader.'
        )}
        data-testid='forseti-pantheon-withLeadingDealerGameOver'
        key={form.key('ruleset.withLeadingDealerGameOver')}
        {...form.getInputProps('ruleset.withLeadingDealerGameOver', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Bankruptcy')}
        description={i18n._t(
          'End the session below zero points. Riichi requires at least 1,000 points.'
        )}
        data-testid='forseti-pantheon-withTobi'
        key={form.key('ruleset.withTobi')}
        {...form.getInputProps('ruleset.withTobi', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Atamahane')}
        description={i18n._t(
          'Only the closest winner after the discarder in turn order receives a ron win.'
        )}
        data-testid='forseti-pantheon-withAtamahane'
        key={form.key('ruleset.withAtamahane')}
        {...form.getInputProps('ruleset.withAtamahane', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Kazoe yakuman')}
        description={i18n._t('Count 13 or more han as yakuman; otherwise cap hands at sanbaiman.')}
        data-testid='forseti-pantheon-withKazoe'
        key={form.key('ruleset.withKazoe')}
        {...form.getInputProps('ruleset.withKazoe', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Kiriage mangan')}
        description={i18n._t('Round 4 han 30 fu and 3 han 60 fu up to mangan.')}
        data-testid='forseti-pantheon-withKiriageMangan'
        key={form.key('ruleset.withKiriageMangan')}
        {...form.getInputProps('ruleset.withKiriageMangan', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Kuitan')}
        description={i18n._t('Allow tanyao on open hands.')}
        data-testid='forseti-pantheon-withKuitan'
        key={form.key('ruleset.withKuitan')}
        {...form.getInputProps('ruleset.withKuitan', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Akadora')}
        description={i18n._t('Use one red five in each suit.')}
        data-testid='forseti-pantheon-withAkadora'
        key={form.key('ruleset.withAkadora')}
        {...form.getInputProps('ruleset.withAkadora', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Dora highlights')}
        description={i18n._t('Highlight dora tiles during play. Changes apply to new games only.')}
        data-testid='forseti-pantheon-dora-highlights'
        key={form.key('ruleset.disableDoraHighlights')}
        {...form.getInputProps('ruleset.disableDoraHighlights', { type: 'checkbox' })}
        defaultChecked={!form.getValues().ruleset.disableDoraHighlights}
        onChange={(event) =>
          form.setFieldValue('ruleset.disableDoraHighlights', !event.currentTarget.checked)
        }
      />
      <Checkbox
        label={i18n._t('Delayed kan-dora reveal')}
        description={i18n._t(
          'For open and added kans, reveal kan-dora on the discard or before the next replacement draw. Closed kans reveal immediately.'
        )}
        data-testid='forseti-pantheon-delayed-kan-dora'
        key={form.key('ruleset.delayedKanDora')}
        {...form.getInputProps('ruleset.delayedKanDora', { type: 'checkbox' })}
      />
      <Checkbox
        label={i18n._t('Wait popups')}
        description={i18n._t(
          'Show waits and hand values for tenpai hands. Changes apply to new games only.'
        )}
        data-testid='forseti-pantheon-wait-popups'
        key={form.key('ruleset.disableWaitPopups')}
        {...form.getInputProps('ruleset.disableWaitPopups', { type: 'checkbox' })}
        defaultChecked={!form.getValues().ruleset.disableWaitPopups}
        onChange={(event) =>
          form.setFieldValue('ruleset.disableWaitPopups', !event.currentTarget.checked)
        }
      />
      <Select
        label={i18n._t('Turn duration')}
        description={i18n._t(
          'Reserve seconds per round + seconds per decision. The reserve resets each round.'
        )}
        data={Object.entries(turnDurations).map(([value, { label }]) => ({ value, label }))}
        allowDeselect={false}
        data-testid='forseti-pantheon-turn-duration'
        key={form.key('ruleset.turnDuration')}
        {...form.getInputProps('ruleset.turnDuration')}
      />
    </Stack>
  );
};
