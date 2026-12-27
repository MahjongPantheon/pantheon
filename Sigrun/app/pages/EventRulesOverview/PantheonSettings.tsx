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
import { Checkbox, TextInput, Stack, NumberInput } from '@mantine/core';
import { GameConfig, TurnDuration } from 'tsclients/proto/atoms.pb';
import { turnDuration } from '../../../../Common/onlineRules';
import { I18nService } from '../../services/i18n';

export const PantheonSettings: React.FC<{ config: GameConfig; i18n: I18nService }> = ({
  config,
  i18n,
}) => {
  const rules = config.rulesetConfig;
  return (
    <Stack>
      <NumberInput
        label={i18n._t('Initial points')}
        readOnly
        hideControls
        value={rules.startPoints}
      />
      <Checkbox
        label={i18n._t('Tonpuusen')}
        description={i18n._t('Play East 1 to East 4 only.')}
        readOnly
        checked={rules.tonpuusen}
      />
      <Checkbox
        label={i18n._t('Agariyame')}
        description={i18n._t(
          'End the session when the final dealer wins or is tenpai after a draw and is the sole score leader.'
        )}
        readOnly
        checked={rules.withLeadingDealerGameOver}
      />
      <Checkbox
        label={i18n._t('Bankruptcy')}
        description={i18n._t(
          'End the session below zero points. Riichi requires at least 1,000 points.'
        )}
        readOnly
        checked={rules.withTobi}
      />
      <Checkbox
        label={i18n._t('Atamahane')}
        description={i18n._t(
          'Only the closest winner after the discarder in turn order receives a ron win.'
        )}
        readOnly
        checked={rules.withAtamahane}
      />
      <Checkbox
        label={i18n._t('Kazoe yakuman')}
        description={i18n._t('Count 13 or more han as yakuman; otherwise cap hands at sanbaiman.')}
        readOnly
        checked={rules.withKazoe}
      />
      <Checkbox
        label={i18n._t('Kiriage mangan')}
        description={i18n._t('Round 4 han 30 fu and 3 han 60 fu up to mangan.')}
        readOnly
        checked={rules.withKiriageMangan}
      />
      <Checkbox
        label={i18n._t('Kuitan')}
        description={i18n._t('Allow tanyao on open hands.')}
        readOnly
        checked={rules.withKuitan}
      />
      <Checkbox
        label={i18n._t('Akadora')}
        description={i18n._t('Use one red five in each suit.')}
        readOnly
        checked={rules.withAkadora}
      />
      <TextInput
        label={i18n._t('Turn duration')}
        description={i18n._t(
          'Reserve seconds per round + seconds per decision. The reserve resets each round.'
        )}
        readOnly
        value={
          turnDuration(rules.turnDuration ?? TurnDuration.TURN_DURATION_UNSPECIFIED)?.label ??
          '20+5'
        }
      />
      <Checkbox
        label={i18n._t('Delayed kan-dora reveal')}
        description={i18n._t(
          'For open and added kans, reveal kan-dora on the discard or before the next replacement draw. Closed kans reveal immediately.'
        )}
        readOnly
        checked={rules.delayedKanDora === true}
      />
    </Stack>
  );
};
