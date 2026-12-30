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

import { eventTypeForPresentation } from '../../../Common/onlineRules';
import { usePantheonAddon } from '../hooks/pantheonAddon';
import { Divider, Group, NavLink, Stack } from '@mantine/core';
import { ExternalTarget, MainMenuLink } from './MainMenuLink';
import { env } from '../env';
import {
  IconAlertOctagon,
  IconChartArea,
  IconMessages,
  IconDeviceMobileShare,
  IconExternalLink,
  IconFriends,
  IconHandStop,
  IconLanguageHiragana,
  IconList,
  IconLogin,
  IconLogout,
  IconMilitaryRank,
  IconMoonStars,
  IconNotification,
  IconNotes,
  IconOlympics,
  IconRefresh,
  IconRefreshAlert,
  IconScript,
  IconSun,
  IconTimelineEventPlus,
  IconTool,
  IconUserCircle,
  IconUserPlus,
} from '@tabler/icons-react';
import { FlagDe, FlagEn, FlagKo, FlagRu, FlagJa, FlagCn, FlagBe } from '../helpers/flags';
import * as React from 'react';
import { useContext } from 'react';
import { useI18n } from '../hooks/i18n';
import { Event, EventType } from 'tsclients/proto/atoms.pb';
import { useApi } from '../hooks/api';
import { useRoute } from 'wouter';
import { modalsCtx } from '../hooks/modals';
import { authCtx, PrivilegesLevel } from '../hooks/auth';

type MainMenuProps = {
  title?: string;
  closeMenu?: () => void;
  dark: boolean;
  toggleColorScheme: () => void;
  toggleDimmed: () => void;
  saveLang: (lang: string) => void;
  eventData: Event | null;
  testIdScope: 'drawer' | 'sidebar';
};

export const MainMenu = ({
  title,
  closeMenu,
  dark,
  toggleColorScheme,
  toggleDimmed,
  saveLang,
  eventData,
  testIdScope,
}: MainMenuProps) => {
  const addonEnabled = usePantheonAddon();
  const i18n = useI18n();
  const visibleEventType = eventTypeForPresentation(eventData?.type, addonEnabled);
  const api = useApi();
  const modals = useContext(modalsCtx);
  const { isLoggedIn, privilegesLevel } = useContext(authCtx);
  const [match, params] = useRoute('/event/:id/:subpath');
  const [matchEdit, paramsEdit] = useRoute('/ownedEvents/edit/:id');
  const [matchPrivileges, paramsPrivileges] = useRoute('/ownedEvents/privileges/:id');
  const rebuildScoring = (eid: number) => {
    api.rebuildScoring(eid).then(() => {
      window.location.reload();
    });
  };
  const eventId = (match ? params : matchEdit ? paramsEdit : paramsPrivileges)?.id;

  return (
    <Stack justify='space-between' style={{ height: '100%' }}>
      <Stack gap={0}>
        {(match || matchEdit || matchPrivileges) && (
          <>
            <Divider
              size='xs'
              mt={10}
              mb={10}
              label={i18n._t('Event: %1', [title])}
              labelPosition='center'
            />
            <MainMenuLink
              testId={`forseti-menu-${testIdScope}-event-page`}
              external={ExternalTarget.SIGRUN}
              href={`${env.urls.sigrun}/event/${eventId}/info`}
              icon={<IconExternalLink size={18} />}
              text={i18n._t('Open event page')}
              onClick={closeMenu}
            />
            {privilegesLevel >= PrivilegesLevel.ADMIN && (
              <MainMenuLink
                testId={`forseti-menu-${testIdScope}-event-settings`}
                href={`/ownedEvents/edit/${eventId}`}
                icon={<IconTool size={18} />}
                text={i18n._t('Settings')}
                onClick={closeMenu}
              />
            )}
            {eventData && privilegesLevel >= PrivilegesLevel.REFEREE && (
              <MainMenuLink
                testId={`forseti-menu-${testIdScope}-event-notes`}
                href={`/event/${eventId}/notes`}
                icon={<IconNotes size={18} />}
                text={i18n._t('Referee notes')}
                onClick={closeMenu}
              />
            )}
            {eventData && !eventData.finished && (
              <>
                {privilegesLevel >= PrivilegesLevel.ADMIN && (
                  <MainMenuLink
                    testId={`forseti-menu-${testIdScope}-event-privileges`}
                    href={`/ownedEvents/privileges/${eventId}`}
                    icon={<IconMilitaryRank size={18} />}
                    text={i18n._t('Manage privileges')}
                    onClick={closeMenu}
                  />
                )}
                {privilegesLevel >= PrivilegesLevel.REFEREE && (
                  <MainMenuLink
                    testId={`forseti-menu-${testIdScope}-event-players`}
                    href={`/event/${eventId}/players`}
                    icon={<IconFriends size={18} />}
                    text={i18n._t('Manage players')}
                    onClick={closeMenu}
                  />
                )}
                {visibleEventType !== EventType.EVENT_TYPE_ONLINE &&
                  (!addonEnabled || visibleEventType !== EventType.EVENT_TYPE_PANTHEON) && (
                    <>
                      <MainMenuLink
                        testId={`forseti-menu-${testIdScope}-event-penalties`}
                        href={`/event/${eventId}/penalties`}
                        icon={<IconAlertOctagon size={18} />}
                        text={i18n._t('Penalties')}
                        onClick={closeMenu}
                      />
                      <MainMenuLink
                        testId={`forseti-menu-${testIdScope}-event-games`}
                        href={`/event/${eventId}/games`}
                        icon={<IconOlympics size={18} />}
                        text={i18n._t('Manage games')}
                        onClick={closeMenu}
                      />
                    </>
                  )}
                {eventData?.isPrescripted && privilegesLevel >= PrivilegesLevel.ADMIN && (
                  <MainMenuLink
                    testId={`forseti-menu-${testIdScope}-event-seating`}
                    href={`/event/${eventId}/prescript`}
                    icon={<IconScript size={18} />}
                    text={i18n._t('Predefined seating')}
                    onClick={closeMenu}
                  />
                )}
              </>
            )}
            {eventData && !eventData.finished && privilegesLevel >= PrivilegesLevel.ADMIN && (
              <Divider
                size='xs'
                mt={10}
                mb={10}
                label={i18n._t('Danger zone')}
                labelPosition='center'
              />
            )}
            {privilegesLevel === PrivilegesLevel.SUPERADMIN && eventData && !eventData.finished && (
              <NavLink
                data-testid={`forseti-menu-${testIdScope}-rebuild-scoring`}
                label={i18n._t('Rebuild scoring')}
                styles={{ label: { fontSize: '18px', color: 'red' } }}
                onClick={() => {
                  closeMenu?.();
                  rebuildScoring(parseInt(eventId ?? '', 10));
                }}
                leftSection={<IconRefreshAlert />}
              />
            )}
            {eventData && !eventData.finished && privilegesLevel >= PrivilegesLevel.ADMIN && (
              <NavLink
                data-testid={`forseti-menu-${testIdScope}-recalculate-achievements`}
                label={i18n._t('Recalculate achievements')}
                styles={{ label: { fontSize: '18px', color: 'red' } }}
                leftSection={<IconRefresh />}
                onClick={() => {
                  closeMenu?.();
                  modals.setRecalcAchievementsModalData({
                    id: parseInt(eventId ?? '', 10),
                    title: eventData?.title ?? '',
                  });
                  modals.showRecalcAchievementsModal();
                }}
              />
            )}
            {eventData && !eventData.finished && privilegesLevel >= PrivilegesLevel.ADMIN && (
              <NavLink
                data-testid={`forseti-menu-${testIdScope}-recalculate-player-stats`}
                label={i18n._t('Recalculate players stats')}
                styles={{ label: { fontSize: '18px', color: 'red' } }}
                leftSection={<IconRefresh />}
                onClick={() => {
                  closeMenu?.();
                  modals.setRecalcPlayerStatsModalData({
                    id: parseInt(eventId ?? '', 10),
                    title: eventData?.title ?? '',
                  });
                  modals.showRecalcPlayerStatsModal();
                }}
              />
            )}
            {eventData && !eventData.finished && privilegesLevel >= PrivilegesLevel.ADMIN && (
              <NavLink
                data-testid={`forseti-menu-${testIdScope}-finish-event`}
                label={i18n._t('Finish event')}
                styles={{ label: { fontSize: '18px', color: 'red' } }}
                leftSection={<IconHandStop />}
                onClick={() => {
                  closeMenu?.();
                  modals.setStopEventModalData({
                    id: parseInt(eventId ?? '', 10),
                    title: eventData?.title ?? '',
                  });
                  modals.showStopEventModal();
                }}
              />
            )}
          </>
        )}
        <Divider
          size='xs'
          mt={10}
          mb={10}
          label={i18n._t('Common actions')}
          labelPosition='center'
        />
        <MainMenuLink
          testId={`forseti-menu-${testIdScope}-all-events`}
          external={ExternalTarget.SIGRUN}
          href={`${env.urls.sigrun}`}
          icon={<IconExternalLink size={18} />}
          text={i18n._t('All events')}
          onClick={closeMenu}
        />
        {isLoggedIn && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-my-events`}
            href={'/ownedEvents'}
            icon={<IconList size={20} />}
            text={i18n._t('My events')}
            onClick={closeMenu}
          />
        )}
        {isLoggedIn && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-create-event`}
            href={'/ownedEvents/new'}
            icon={<IconTimelineEventPlus size={20} />}
            text={i18n._t('Create new event')}
            onClick={closeMenu}
          />
        )}
        {!isLoggedIn && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-sign-in`}
            href={'/profile/login'}
            icon={<IconLogin size={18} />}
            text={i18n._t('Sign in')}
            onClick={closeMenu}
          />
        )}
        {!isLoggedIn && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-sign-up`}
            href='/profile/signup'
            icon={<IconUserPlus size={18} />}
            text={i18n._t('Sign up')}
            onClick={closeMenu}
          />
        )}
        {privilegesLevel === PrivilegesLevel.SUPERADMIN && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-register-player`}
            href='/profile/signupAdmin'
            icon={<IconUserPlus size={18} />}
            text={i18n._t('Register player')}
            onClick={closeMenu}
          />
        )}
        {privilegesLevel === PrivilegesLevel.SUPERADMIN && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-system-stats`}
            href='/stats'
            icon={<IconChartArea size={18} />}
            text={i18n._t('System stats')}
            onClick={closeMenu}
          />
        )}
        {privilegesLevel === PrivilegesLevel.SUPERADMIN && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-annual-report`}
            href='/annual-report'
            icon={<IconChartArea size={18} />}
            text={i18n._t('Annual report')}
            onClick={closeMenu}
          />
        )}
        {addonEnabled && privilegesLevel === PrivilegesLevel.SUPERADMIN && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-messages`}
            href='/messages'
            icon={<IconMessages size={18} />}
            text={i18n._t('Messages')}
            onClick={closeMenu}
          />
        )}
        {isLoggedIn && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-edit-profile`}
            href='/profile/manage'
            icon={<IconUserCircle size={18} />}
            text={i18n._t('Edit profile')}
            onClick={closeMenu}
          />
        )}
        {isLoggedIn && !!import.meta.env.VITE_BOT_NICKNAME && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-notifications`}
            href='/profile/notifications'
            icon={<IconNotification size={18} />}
            text={i18n._t('Notifications')}
            onClick={closeMenu}
          />
        )}
        {isLoggedIn && (
          <MainMenuLink
            testId={`forseti-menu-${testIdScope}-sign-out`}
            href='/profile/logout'
            icon={<IconLogout size={18} />}
            text={i18n._t('Sign out')}
            onClick={closeMenu}
          />
        )}
        <MainMenuLink
          testId={`forseti-menu-${testIdScope}-open-assistant`}
          external={ExternalTarget.TYR}
          href={env.urls.tyr}
          icon={<IconDeviceMobileShare size={20} />}
          text={i18n._t('Open assistant')}
          onClick={closeMenu}
        />
      </Stack>
      <Group mt={0} gap={0}>
        <NavLink
          data-testid={`forseti-menu-${testIdScope}-language`}
          styles={{ label: { fontSize: '18px' }, children: { paddingLeft: 0 } }}
          leftSection={<IconLanguageHiragana size={20} />}
          label={i18n._t('Language')}
        >
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-en`}
            onClick={() => {
              saveLang('en');
              closeMenu?.();
            }}
            leftSection={<FlagEn width={24} />}
            label='en'
          />
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-ru`}
            onClick={() => {
              saveLang('ru');
              closeMenu?.();
            }}
            leftSection={<FlagRu width={24} />}
            label='ru'
          />
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-de`}
            onClick={() => {
              saveLang('de');
              closeMenu?.();
            }}
            leftSection={<FlagDe width={24} />}
            label='de'
          />
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-ko`}
            onClick={() => {
              saveLang('ko');
              closeMenu?.();
            }}
            leftSection={<FlagKo width={24} />}
            label='ko'
          />
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-jp`}
            onClick={() => {
              saveLang('jp');
              closeMenu?.();
            }}
            leftSection={<FlagJa width={24} />}
            label='jp'
          />
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-cn`}
            onClick={() => {
              saveLang('cn');
              closeMenu?.();
            }}
            leftSection={<FlagCn width={24} />}
            label='cn'
          />
          <NavLink
            data-testid={`forseti-menu-${testIdScope}-language-be`}
            onClick={() => {
              saveLang('be');
              closeMenu?.();
            }}
            leftSection={<FlagBe width={24} />}
            label='be'
          />
        </NavLink>
        <NavLink
          data-testid={`forseti-menu-${testIdScope}-dimmed-colors`}
          styles={{ label: { fontSize: '18px' } }}
          leftSection={<IconSun size={20} />}
          onClick={() => {
            toggleDimmed();
            closeMenu?.();
          }}
          label={i18n._t('Toggle dimmed colors')}
        />
        <NavLink
          data-testid={`forseti-menu-${testIdScope}-color-scheme`}
          styles={{ label: { fontSize: '18px' } }}
          leftSection={dark ? <IconSun size={20} /> : <IconMoonStars size={20} />}
          onClick={() => {
            toggleColorScheme();
            closeMenu?.();
          }}
          label={i18n._t('Toggle color scheme')}
        />
      </Group>
    </Stack>
  );
};
