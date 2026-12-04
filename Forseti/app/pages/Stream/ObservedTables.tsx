import {
  Alert,
  Anchor,
  Container,
  Group,
  Loader,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { RoundOutcome } from 'tsclients/proto/atoms.pb';
import { type StreamTable } from 'tsclients/proto/mimir.pb';
import { Link, Redirect } from 'wouter';
import { useApi } from '../../hooks/api';
import { authCtx } from '../../hooks/auth';
import { useI18n } from '../../hooks/i18n';
import { useStorage } from '../../hooks/storage';

export function StreamPage({ children }: { children: ReactNode }) {
  const { isLoggedIn } = useContext(authCtx);
  const storage = useStorage();
  if (!storage.getPersonId()) return <Redirect to='/profile/login' />;
  if (!isLoggedIn) return <Loader />;
  return (
    <Container py='lg'>
      <Stack>{children}</Stack>
    </Container>
  );
}

export function useStreamData<T>(load: () => Promise<T>, delay?: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    const request = async () => {
      try {
        const value = await load();
        if (active) {
          setData(value);
          setError(false);
        }
      } catch {
        if (active) {
          setData(undefined);
          setError(true);
        }
      } finally {
        if (active && delay) timeout = setTimeout(request, delay);
      }
    };
    void request();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [load, delay, refresh]);
  return { data, error, reload: () => setRefresh((value) => value + 1) };
}

export function useStreamLabels() {
  const i18n = useI18n();
  return {
    planned: i18n._t('Planned games'),
    active: i18n._t('Active games'),
    empty: i18n._t('No tables available'),
    name: (table: StreamTable) =>
      table.tableIndex != null ? i18n._t('Table %1', [table.tableIndex]) : i18n._t('Game'),
  };
}

function RequestError() {
  const i18n = useI18n();
  return <Alert color='red'>{i18n._t('Unable to load stream data')}</Alert>;
}

export function ObservedEvents() {
  return (
    <StreamPage>
      <ObservedEventList />
    </StreamPage>
  );
}

function ObservedEventList() {
  const api = useApi();
  const i18n = useI18n();
  const load = useCallback(async () => {
    const ids = await api.getObservedEventIds();
    return ids.length ? api.getEventsById(ids) : [];
  }, [api]);
  const { data: events, error } = useStreamData(load);
  return (
    <>
      <Title order={2}>{i18n._t('Observed events')}</Title>
      {error ? (
        <RequestError />
      ) : !events ? (
        <Loader />
      ) : events.length === 0 ? (
        <Text>{i18n._t('No events assigned for observation')}</Text>
      ) : (
        events.map((event) => (
          <Anchor component={Link} to={`/event/${event.id}/observe`} key={event.id}>
            {event.title}
          </Anchor>
        ))
      )}
    </>
  );
}

export function ObservedTables({ params }: { params: { id: string } }) {
  return (
    <StreamPage>
      <ObservedTableList key={params.id} eventId={Number(params.id)} />
    </StreamPage>
  );
}

function ObservedTableList({ eventId }: { eventId: number }) {
  const api = useApi();
  const i18n = useI18n();
  const labels = useStreamLabels();
  const load = useCallback(() => api.getObservedTables(eventId), [api, eventId]);
  const { data: tables, error } = useStreamData(load, 5000);
  const loadEvent = useCallback(
    async () => (await api.getEventsById([eventId]))[0],
    [api, eventId]
  );
  const { data: event } = useStreamData(loadEvent);
  return (
    <>
      <Title order={2}>{event?.title ?? i18n._t('Observed tables')}</Title>
      {error ? (
        <RequestError />
      ) : !tables ? (
        <Loader />
      ) : tables.length === 0 ? (
        <Text>{labels.empty}</Text>
      ) : (
        [true, false].map((planned) => {
          const group = tables.filter((table) => table.planned === planned);
          return (
            group.length > 0 && (
              <Stack key={String(planned)}>
                <Title order={3}>{planned ? labels.planned : labels.active}</Title>
                {group.map((table) => (
                  <Paper key={table.sessionHash} withBorder p='md'>
                    <Anchor component={Link} to={`/event/${eventId}/observe/${table.sessionHash}`}>
                      {labels.name(table)} ·{' '}
                      {table.players.map((player) => player.title).join(', ')}
                    </Anchor>
                  </Paper>
                ))}
              </Stack>
            )
          );
        })
      )}
    </>
  );
}

export function ObservedTable({ params }: { params: { id: string; sessionHash: string } }) {
  return (
    <StreamPage>
      <ObservedGame
        key={`${params.id}/${params.sessionHash}`}
        eventId={Number(params.id)}
        sessionHash={params.sessionHash}
      />
    </StreamPage>
  );
}

function ObservedGame({ eventId, sessionHash }: { eventId: number; sessionHash: string }) {
  const api = useApi();
  const i18n = useI18n();
  const labels = useStreamLabels();
  const load = useCallback(
    () => api.getObservedTable(eventId, sessionHash),
    [api, eventId, sessionHash]
  );
  const { data, error } = useStreamData(load, 3000);
  const { view, rounds } = data ?? {};
  if (error) return <RequestError />;
  if (!view?.table || !view.state) return <Loader />;
  const { table, state, timer } = view;
  const outcomes: Partial<Record<RoundOutcome, string>> = {
    [RoundOutcome.ROUND_OUTCOME_RON]: i18n._t('Ron'),
    [RoundOutcome.ROUND_OUTCOME_MULTIRON]: i18n._t('Multiple ron'),
    [RoundOutcome.ROUND_OUTCOME_TSUMO]: i18n._t('Tsumo'),
    [RoundOutcome.ROUND_OUTCOME_DRAW]: i18n._t('Exhaustive draw'),
    [RoundOutcome.ROUND_OUTCOME_ABORT]: i18n._t('Abortive draw'),
    [RoundOutcome.ROUND_OUTCOME_CHOMBO]: i18n._t('Chombo'),
    [RoundOutcome.ROUND_OUTCOME_NAGASHI]: i18n._t('Nagashi mangan'),
  };

  return (
    <>
      <Anchor component={Link} to={`/event/${eventId}/observe`}>
        {i18n._t('Observed tables')}
      </Anchor>
      <Title order={2}>{labels.name(table)}</Title>
      <Group>
        {table.planned && <Text>{labels.planned}</Text>}
        <Text>{i18n._t('Round %1', [state.roundIndex])}</Text>
        <Text>
          {i18n._t('Honba')}: {state.honbaCount}
        </Text>
        <Text>
          {i18n._t('Riichi')}: {state.riichiCount}
        </Text>
        {timer?.started && (
          <Text>
            {i18n._t('Time remaining')}: {Math.max(0, timer.timeRemaining)} s
          </Text>
        )}
      </Group>
      <Table striped>
        <Table.Tbody>
          {table.players.map((player) => (
            <Table.Tr key={player.id}>
              <Table.Th scope='row'>
                {player.title}
                {state.dealer === player.id ? ` (${i18n._t('Dealer')})` : ''}
              </Table.Th>
              <Table.Td>{player.score.toLocaleString()}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Title order={3}>{i18n._t('Game log')}</Title>
      {!rounds?.length ? (
        <Text>{i18n._t('No rounds yet')}</Text>
      ) : (
        <Table striped>
          <Table.Tbody>
            {rounds.map((round, index) => (
              <Table.Tr key={index}>
                <Table.Th scope='row'>
                  {i18n._t('Round %1', [round.roundIndex])} · {round.honba}
                  {outcomes[round.outcome] && ` · ${outcomes[round.outcome]}`}
                </Table.Th>
                {table.players.map((player) => {
                  const delta =
                    round.scoresDelta.find((score) => score.playerId === player.id)?.score ?? 0;
                  return (
                    <Table.Td key={player.id}>
                      {player.title} {delta > 0 ? `+${delta}` : delta}
                    </Table.Td>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </>
  );
}
