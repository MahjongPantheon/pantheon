import { eventTypeForPresentation } from '../../../../Common/onlineRules';
import { usePantheonAddon } from '../../hooks/pantheonAddon';
/*  Forseti: personal area & event control panel
 *  Copyright (C) 2023  o.klimenko aka ctizen
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import * as React from 'react';
import { I18nService } from '../../services/i18n';
import {
  IconAdjustments,
  IconFriends,
  IconListCheck,
  IconNetwork,
  IconTool,
  IconTournament,
} from '@tabler/icons-react';
import { Tabs } from '@mantine/core';
import { FormHandle } from './types';
import { EventType } from 'tsclients/proto/atoms.pb';

type TabsProps = {
  i18n: I18nService;
  form: FormHandle;
};

export const TabsList: React.FC<TabsProps> = ({ form, i18n }) => {
  const addonEnabled = usePantheonAddon();
  const eventType = eventTypeForPresentation(
    form.useWatchValue('event.type') ?? EventType.EVENT_TYPE_LOCAL,
    addonEnabled
  );
  return (
    <>
      <Tabs.Tab
        data-testid='forseti-event-settings-tab-basic'
        value='basic'
        leftSection={<IconTool size='0.8rem' />}
      >
        {i18n._t('Basic settings')}
      </Tabs.Tab>
      {eventType === EventType.EVENT_TYPE_LOCAL && (
        <Tabs.Tab
          data-testid='forseti-event-settings-tab-local'
          value={EventType.EVENT_TYPE_LOCAL}
          leftSection={<IconFriends size='0.8rem' />}
        >
          {i18n._t('Local event settings')}
        </Tabs.Tab>
      )}
      {eventType === EventType.EVENT_TYPE_TOURNAMENT && (
        <Tabs.Tab
          data-testid='forseti-event-settings-tab-tournament'
          value={EventType.EVENT_TYPE_TOURNAMENT}
          leftSection={<IconTournament size='0.8rem' />}
        >
          {i18n._t('Tournament settings')}
        </Tabs.Tab>
      )}
      {(eventType === EventType.EVENT_TYPE_ONLINE ||
        (addonEnabled &&
          (eventType === EventType.EVENT_TYPE_PANTHEON ||
            eventType === EventType.EVENT_TYPE_ONLINE_TOURNAMENT))) && (
        <Tabs.Tab
          data-testid='forseti-event-settings-tab-online'
          value={eventType}
          leftSection={<IconNetwork size='0.8rem' />}
        >
          {i18n._t('Online event settings')}
        </Tabs.Tab>
      )}
      {(!addonEnabled ||
        (eventType !== EventType.EVENT_TYPE_PANTHEON &&
          eventType !== EventType.EVENT_TYPE_ONLINE_TOURNAMENT)) && (
        <Tabs.Tab
          data-testid='forseti-event-settings-tab-ruleset'
          value='ruleset_tuning'
          leftSection={<IconAdjustments size='0.8rem' />}
        >
          {i18n._t('Ruleset tuning')}
        </Tabs.Tab>
      )}

      {(!addonEnabled ||
        (eventType !== EventType.EVENT_TYPE_PANTHEON &&
          eventType !== EventType.EVENT_TYPE_ONLINE_TOURNAMENT)) && (
        <Tabs.Tab
          data-testid='forseti-event-settings-tab-yaku'
          value='yaku_tuning'
          leftSection={<IconListCheck size='0.8rem' />}
        >
          {i18n._t('Yaku settings')}
        </Tabs.Tab>
      )}
    </>
  );
};
