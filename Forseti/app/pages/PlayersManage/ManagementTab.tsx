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
import { useApi } from '../../hooks/api';
import { useContext, useState } from 'react';
import { useI18n } from '../../hooks/i18n';
import {
  GameConfig,
  RegisteredPlayer,
  Event,
  EventType,
  PlatformType,
  TableState,
} from 'tsclients/proto/atoms.pb';
import {
  ActionIcon,
  Text,
  Badge,
  Box,
  Group,
  Modal,
  rem,
  Space,
  Stack,
  Button,
  useMantineColorScheme,
  useMantineTheme,
} from '@mantine/core';
import { IconArmchair, IconArmchairOff, IconUserX, IconReplace, IconX } from '@tabler/icons-react';
import { PlayerSelector } from './PlayerSelector';
import { useDisclosure } from '@mantine/hooks';
import { Filler } from '../../helpers/filler';
import { PlayerAvatar } from '../../components/PlayerAvatar';
import { authCtx, PrivilegesLevel } from '../../hooks/auth';
import { canChangeSeating } from '../../helpers/canChangeSeating';
import { notifications } from '@mantine/notifications';
import { BOT_REPLACEMENT_ID, isOnlineTournament } from '../../../../Common/pantheonTournament';

export const ManagementTab: React.FC<{
  eventId: number;
  players: RegisteredPlayer[];
  setPlayers: (players: RegisteredPlayer[]) => void;
  config?: GameConfig;
  event?: Event;
  tables?: TableState[];
}> = ({ eventId, players, setPlayers, config, event, tables }) => {
  const api = useApi();
  const addonEnabled = usePantheonAddon();
  const visibleEventType = eventTypeForPresentation(event?.type, addonEnabled);
  const i18n = useI18n();
  const { privilegesLevel } = useContext(authCtx);
  const [replacementDlgOpened, replacementDlgCtrl] = useDisclosure(false);
  const [replPlayerData, setReplPlayerData] = useState<RegisteredPlayer | null>(null);
  const [includeSeatingLoading, setIncludeSeatingLoading] = useState<Record<number, boolean>>({});
  const [unregisterLoading, setUnregisterLoading] = useState<Record<number, boolean>>({});
  const [registeringLobby, setRegisteringLobby] = useState(false);
  const [botsLoading, setBotsLoading] = useState(false);
  const onlineTournament = addonEnabled && isOnlineTournament(config ?? {});
  const theme = useMantineTheme();
  const isDark = useMantineColorScheme().colorScheme === 'dark';

  const toggleIncludeSeating = (playerId: number) => {
    setIncludeSeatingLoading({ ...includeSeatingLoading, [playerId]: true });
    const playerIdx = players.findIndex((p) => p.id === playerId);
    api
      .updateSeatingFlag(playerId, eventId, !players[playerIdx]?.ignoreSeating)
      .then((r) => {
        if (r) {
          setPlayers([
            ...players.slice(0, playerIdx),
            { ...players[playerIdx], ignoreSeating: !players[playerIdx].ignoreSeating },
            ...players.slice(playerIdx + 1),
          ]);
        }
      })
      .catch((err: Error) => {
        notifications.show({
          title: i18n._t('Error has occurred'),
          message: err.message,
          color: 'red',
        });
      })
      .finally(() => {
        setIncludeSeatingLoading({ ...includeSeatingLoading, [playerId]: false });
      });
  };

  const unregisterPlayer = (playerId: number) => {
    setUnregisterLoading({ ...unregisterLoading, [playerId]: true });
    api.unregisterPlayer(playerId, eventId).then((r) => {
      if (r) {
        const playerIdx = players.findIndex((p) => p.id === playerId);
        setPlayers([...players.slice(0, playerIdx), ...players.slice(playerIdx + 1)]);
        setUnregisterLoading({ ...unregisterLoading, [playerId]: false });
      }
    });
  };

  const updateReplacement = (
    player: RegisteredPlayer | null,
    replacement: Pick<RegisteredPlayer, 'id' | 'title' | 'hasAvatar' | 'lastUpdate'> | null
  ) => {
    if (!player) {
      return;
    }
    const playerIdx = players.findIndex((p) => p.id === player.id);
    api
      .updatePlayerReplacement(player.id, eventId, replacement ? replacement.id : -1)
      .then((r) => {
        if (r) {
          setPlayers([
            ...players.slice(0, playerIdx),
            {
              ...players[playerIdx],
              replacedBy: replacement
                ? {
                    id: replacement.id,
                    title: replacement.title,
                    hasAvatar: replacement.hasAvatar,
                    lastUpdate: replacement.lastUpdate,
                  }
                : null,
            },
            ...players.slice(playerIdx + 1),
          ]);
        }
      })
      .catch((err: Error) =>
        notifications.show({
          title: i18n._t('Error has occurred'),
          message: err.message,
          color: 'red',
        })
      );
  };

  const showAddRemove = !event?.tournamentStarted && privilegesLevel >= PrivilegesLevel.ADMIN;
  const showReplace = visibleEventType !== EventType.EVENT_TYPE_LOCAL;
  const mayUseSeatingIgnore =
    (config?.syncStart === true ||
      visibleEventType === EventType.EVENT_TYPE_ONLINE ||
      (addonEnabled && visibleEventType === EventType.EVENT_TYPE_PANTHEON)) &&
    !config?.isPrescripted;

  return (
    <>
      {onlineTournament &&
        config?.freeParticipation &&
        privilegesLevel >= PrivilegesLevel.ADMIN && (
          <Button
            data-testid='forseti-players-register-lobby'
            loading={registeringLobby}
            disabled={
              !!event?.tournamentStarted ||
              !!config.isFinished ||
              !canChangeSeating(config, event, tables)
            }
            onClick={() => {
              setRegisteringLobby(true);
              api
                .registerLobbyPlayers(eventId)
                .then(async () => setPlayers(await api.getAllPlayers(eventId)))
                .catch((error: Error) =>
                  notifications.show({ color: 'red', message: error.message })
                )
                .finally(() => setRegisteringLobby(false));
            }}
          >
            {i18n._t('Register all players online in this lobby')}
          </Button>
        )}
      {onlineTournament && privilegesLevel >= PrivilegesLevel.ADMIN && (
        <Button
          data-testid='forseti-players-add-tournament-bots'
          loading={botsLoading}
          disabled={
            !canChangeSeating(config, event, tables) ||
            players.filter((p) => !p.ignoreSeating).length % 4 === 0
          }
          onClick={() => {
            setBotsLoading(true);
            api
              .addTournamentBots(eventId)
              .then(async () => setPlayers(await api.getAllPlayers(eventId)))
              .catch((err: Error) =>
                notifications.show({
                  title: i18n._t('Error has occurred'),
                  message: err.message,
                  color: 'red',
                })
              )
              .finally(() => setBotsLoading(false));
          }}
        >
          {i18n._t('Fill empty seats with bot players')}
        </Button>
      )}
      <Modal
        data-testid='forseti-players-replacement-modal'
        centered
        opened={replacementDlgOpened}
        onClose={replacementDlgCtrl.close}
        title={i18n._t('Select replacement player for %1', [replPlayerData?.title])}
      >
        <PlayerSelector
          testId='forseti-players-replacement-selector'
          includeCodeAccounts={addonEnabled && !!config?.isOnline}
          eventId={eventId}
          excludePlayers={players.map((p) => p.id)}
          placeholder={i18n._t('Find replacement player by name or ID...')}
          onPlayerSelect={(newRepl) => {
            replacementDlgCtrl.close();
            updateReplacement(replPlayerData, newRepl);
          }}
        />
        <Filler h='200px' />
      </Modal>
      <Box pos='relative' style={{ minHeight: '400px' }}>
        {showAddRemove && (
          <>
            <Space h='xl' />
            <Group grow>
              <PlayerSelector
                testId='forseti-players-add-selector'
                includeCodeAccounts={addonEnabled && !!config?.isOnline}
                eventId={eventId}
                excludePlayers={players.map((p) => p.id)}
                placeholder={i18n._t('Find and add player by name or ID...')}
                onPlayerSelect={(newPlayer) => {
                  api.registerPlayer(newPlayer.id, eventId).then(async (success) => {
                    if (success) {
                      setPlayers(await api.getAllPlayers(eventId));
                    }
                  });
                }}
              />
            </Group>
          </>
        )}
        <Space h='xl' />
        <Stack justify='flex-start' gap='0'>
          {players.map((p, idx) => (
            <Group
              data-testid={`forseti-players-row-${p.id}`}
              key={`ev_${p.id}`}
              style={{
                padding: '10px',
                backgroundColor:
                  idx % 2 ? (isDark ? theme.colors.dark[7] : theme.colors.gray[1]) : 'transparent',
              }}
            >
              <Group style={{ flex: 1, minWidth: '300px' }}>
                <PlayerAvatar p={p} />
                <Stack gap='0'>
                  <Text>{p.title}</Text>
                  {config?.isOnline && (
                    <Text c='dimmed'>
                      {event?.platformId === PlatformType.PLATFORM_TYPE_RONIN
                        ? p.roninId
                        : p.tenhouId}
                    </Text>
                  )}
                </Stack>
                {showReplace && !p.replacedBy && (
                  <ActionIcon
                    data-testid={`forseti-players-replace-${p.id}`}
                    title={i18n._t('Replace player with someone else')}
                    variant='subtle'
                    size='lg'
                    color='indigo'
                    onClick={() => {
                      if (onlineTournament) {
                        updateReplacement(p, {
                          id: BOT_REPLACEMENT_ID,
                          title: i18n._t('Smart bot'),
                          hasAvatar: false,
                          lastUpdate: '',
                        });
                        return;
                      }
                      setReplPlayerData(p);
                      replacementDlgCtrl.open();
                    }}
                  >
                    <IconReplace />
                  </ActionIcon>
                )}
                {showReplace && !!p.replacedBy && (
                  <Badge
                    color='red'
                    variant='dot'
                    title={i18n._t('Replaced by %1', [p.replacedBy.title])}
                    pr={3}
                    rightSection={
                      <ActionIcon
                        data-testid={`forseti-players-remove-replacement-${p.id}`}
                        size='xs'
                        radius='xl'
                        variant='transparent'
                        aria-label={i18n._t('Remove replacement')}
                        title={i18n._t('Remove replacement')}
                        onClick={() => {
                          updateReplacement(p, null);
                        }}
                      >
                        <IconX size={rem(16)} />
                      </ActionIcon>
                    }
                  >
                    {p.replacedBy.title}
                  </Badge>
                )}
              </Group>
              <Group>
                {mayUseSeatingIgnore && (
                  <ActionIcon
                    data-testid={`forseti-players-toggle-seating-${p.id}`}
                    title={
                      p.ignoreSeating
                        ? i18n._t('Player is excluded from next seating. Click to include')
                        : i18n._t('Player is included in next seating. Click to exclude')
                    }
                    loading={includeSeatingLoading[p.id]}
                    disabled={!canChangeSeating(config, event, tables)}
                    variant={p.ignoreSeating ? 'outline' : 'filled'}
                    size='lg'
                    color={p.ignoreSeating ? 'gray' : 'green'}
                    onClick={() => toggleIncludeSeating(p.id)}
                  >
                    {p.ignoreSeating ? <IconArmchairOff /> : <IconArmchair />}
                  </ActionIcon>
                )}
                {showAddRemove && (
                  <ActionIcon
                    data-testid={`forseti-players-remove-${p.id}`}
                    title={i18n._t('Remove player from event')}
                    loading={unregisterLoading[p.id]}
                    variant='filled'
                    size='lg'
                    color='red'
                    onClick={() => unregisterPlayer(p.id)}
                  >
                    <IconUserX />
                  </ActionIcon>
                )}
              </Group>
            </Group>
          ))}
        </Stack>
        <Filler h='150px' />
      </Box>
    </>
  );
};
