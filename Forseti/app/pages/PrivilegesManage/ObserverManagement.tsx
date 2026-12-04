import { Alert, Button, Group, Stack, Text, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { EventObserver } from 'tsclients/proto/frey.pb';
import { useApi } from '../../hooks/api';
import { useI18n } from '../../hooks/i18n';
import { PlayerSelector } from '../PlayersManage/PlayerSelector';

export function ObserverManagement({ eventId }: { eventId: number }) {
  const api = useApi();
  const i18n = useI18n();
  const [observers, setObservers] = useState<EventObserver[]>([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getEventObservers(eventId)
      .then((value) => {
        if (active) setObservers(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [api, eventId]);

  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError(false);
    try {
      await action();
      setObservers(await api.getEventObservers(eventId));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack mt='xl'>
      <Title order={5}>{i18n._t('Event observers')}</Title>
      {error && <Alert color='red'>{i18n._t('Error has occurred')}</Alert>}
      <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
        <Stack>
          <PlayerSelector
            testId='forseti-privileges-add-observer'
            eventId={eventId}
            excludePlayers={observers.map((observer) => observer.personId)}
            placeholder={i18n._t('Find and add observer by name...')}
            onPlayerSelect={({ id }) => void change(() => api.addEventObserver(id, eventId))}
          />
          {observers.map((observer) => (
            <Group justify='space-between' key={observer.ruleId}>
              <Text>{observer.personName}</Text>
              <Button
                variant='subtle'
                color='red'
                onClick={() => void change(() => api.removeEventObserver(observer.ruleId))}
              >
                {i18n._t('Remove observer')}
              </Button>
            </Group>
          ))}
        </Stack>
      </fieldset>
    </Stack>
  );
}
