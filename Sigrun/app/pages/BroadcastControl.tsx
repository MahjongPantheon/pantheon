import {
  ActionIcon,
  Alert,
  Anchor,
  Button,
  Checkbox,
  Container,
  Group,
  Loader,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconRotate } from '@tabler/icons-react';
import { Fragment, useContext, useEffect, useRef, useState } from 'react';
import type { StreamControl, StreamVisualSettings } from 'tsclients/proto/mimir.pb';
import { streamTiles } from '../../../Common/assets/stream-tiles/tiles';
import { MAX_STREAM_DORA_TILE_COPIES, MAX_STREAM_DORA_TILES } from '../../../Common/constants';
import { Meta } from '../components/Meta';
import { env } from '../env';
import {
  getStreamSeatPosition,
  getStreamSeatRows,
  rotateStreamSeatsCounterclockwise,
} from '../helpers/streamSeats';
import { useApi } from '../hooks/api';
import { authCtx } from '../hooks/auth';
import { useI18n } from '../hooks/i18n';
import { useEvent } from '../hooks/useEvent';
import './BroadcastControl.css';

const doraPalette = streamTiles.filter(({ label }) => !label.startsWith('0'));

function canAddDoraTile(tiles: number[], tile: number) {
  return (
    tiles.length < MAX_STREAM_DORA_TILES &&
    tiles.filter((selected) => selected === tile).length < MAX_STREAM_DORA_TILE_COPIES
  );
}

type StreamUpdate = { form: StreamControl; rotateKey: boolean };

function forCurrentRound(form: StreamControl, control: StreamControl): StreamControl {
  if (form.sessionHash !== control.sessionHash || form.roundId === control.roundId) return form;
  return {
    ...form,
    roundId: control.roundId,
    settings: { ...form.settings, doraTiles: [], riichiPlayerIds: [] },
  };
}

export function BroadcastControl({ params }: { params: { eventId: string } }) {
  const { eventId } = params;
  const events = useEvent(eventId);
  const auth = useContext(authCtx);
  const i18n = useI18n();
  const id = Number(eventId);
  return (
    <Container py='lg'>
      <Meta />
      {!events ? (
        <Loader />
      ) : auth.isLoggedIn && events.length === 1 && events[0].id === id ? (
        <Stack>
          <StreamOperator key={`${id}:${auth.userInfo?.id}`} eventId={id} />
        </Stack>
      ) : (
        <Alert color='red'>{i18n._t('Unable to load stream data')}</Alert>
      )}
    </Container>
  );
}

function StreamOperator({ eventId }: { eventId: number }) {
  const api = useApi();
  const i18n = useI18n();
  const [tables, setTables] = useState<Awaited<ReturnType<typeof api.getObservedTables>>>();
  const [refresh, setRefresh] = useState(0);
  const [control, setControl] = useState<StreamControl>();
  const [optimistic, setOptimistic] = useState<StreamControl>();
  const [error, setError] = useState('');
  const [controlError, setControlError] = useState(false);
  const [copiedLink, setCopiedLink] = useState('');
  const obsUrlInput = useRef<HTMLInputElement>(null);
  const updates = useRef<{
    confirmed?: StreamControl;
    active?: StreamUpdate;
    pending?: StreamUpdate;
    generation: number;
  }>({ generation: 0 });

  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    async function readControl() {
      const current = updates.current;
      const generation = current.generation;
      try {
        const [result, nextTables] = await Promise.all([
          api.getStreamControl(eventId),
          api.getObservedTables(eventId),
        ]);
        if (active) {
          setTables(nextTables);
          setControlError(false);
          if (
            !current.active &&
            generation === current.generation &&
            result.revision >= (current.confirmed?.revision ?? 0)
          ) {
            current.confirmed = result;
            setControl(result);
          }
        }
      } catch {
        if (active) setControlError(true);
      } finally {
        if (active) timeout = setTimeout(readControl, 4000);
      }
    }
    void readControl();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [api, eventId, refresh]);

  const form = control && forCurrentRound(optimistic ?? control, control);
  if (!form?.settings || !control || !tables) {
    return controlError ? (
      <Alert color='red'>{i18n._t('Unable to load stream data')}</Alert>
    ) : (
      <Loader />
    );
  }
  const { sessionHash, settings } = form;
  const busy = optimistic !== undefined;
  const selection = tables.find((table) => table.sessionHash === sessionHash);
  const players = selection?.players ?? [];
  const playersByPosition = new Map(
    players.map((player, index) => [getStreamSeatPosition(index, players.length, settings), player])
  );
  const seatRows = getStreamSeatRows(settings.twoCameraLayout);
  const rotateLabel = i18n._t('Rotate seats counterclockwise');
  const options = [true, false]
    .map((planned) => ({
      group: planned ? i18n._t('Planned games') : i18n._t('Active games'),
      items: tables
        .filter((table) => table.planned === planned)
        .map((table) => ({
          value: table.sessionHash,
          label: `${table.tableIndex != null ? i18n._t('Table %1', [table.tableIndex]) : i18n._t('Game')} · ${table.players.map((player) => player.title).join(', ')}`,
        })),
    }))
    .filter((group) => group.items.length > 0);
  const link = control.readKey
    ? `${window.location.origin}/event/${eventId}/broadcast#${control.readKey}`
    : '';

  async function copyObsLink() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        setCopiedLink(link);
        return;
      }
    } catch {
      // Fall back to the selectable input when clipboard access is denied.
    }
    obsUrlInput.current?.focus();
    obsUrlInput.current?.select();
    if (document.execCommand?.('copy')) setCopiedLink(link);
  }

  function apply(update: (current: StreamControl) => StreamControl, rotateKey = false) {
    const current = updates.current;
    const confirmed = current.confirmed;
    if (!confirmed?.settings) return;
    // Merge new edits with the pending form while only one write is in flight.
    const latest = current.pending?.form ?? current.active?.form ?? confirmed;
    const next = update(forCurrentRound(latest, confirmed));
    current.pending = { form: next, rotateKey: rotateKey || !!current.pending?.rotateKey };
    setOptimistic(next);
    if (!current.active) void flush(confirmed.revision);
  }

  function change(update: (current: StreamVisualSettings) => Partial<StreamVisualSettings>) {
    apply((current) => ({
      ...current,
      settings: { ...current.settings, ...update(current.settings) },
    }));
  }

  function selectTable(selected: string | null) {
    apply((current) => ({
      ...current,
      sessionHash: selected ?? '',
      settings: { ...current.settings, doraTiles: [], riichiPlayerIds: [] },
    }));
  }

  async function flush(revision: number) {
    const current = updates.current;
    current.generation++;
    setError('');
    try {
      while (current.pending) {
        const { form: next, rotateKey } = current.pending;
        current.active = current.pending;
        current.pending = undefined;
        const saved = await api.updateStreamControl({
          eventId,
          sessionHash: next.sessionHash,
          settings: next.settings,
          rotateKey,
          expectedRevision: revision,
          roundId: next.roundId,
        });
        revision = saved.revision;
        current.confirmed = saved;
        setControl(saved);
      }
    } catch (failure) {
      current.pending = undefined;
      if (
        failure &&
        typeof failure === 'object' &&
        'code' in failure &&
        failure.code === 'aborted'
      ) {
        setError(i18n._t('Stream settings were changed in another window'));
      } else {
        setError(i18n._t('Unable to save stream settings'));
      }
      setRefresh((value) => value + 1);
    } finally {
      current.active = undefined;
      setOptimistic(undefined);
    }
  }

  const toggles = [
    ['mirror', i18n._t('Mirror overlay')],
    ['scoreFromZero', i18n._t('Show scores relative to starting points')],
    ['fullScore', i18n._t('Show full scores')],
    ['doraIndicators', i18n._t('Show dora indicators')],
    ['showResults', i18n._t('Show last round result')],
    ['forceShowResults', i18n._t('Keep last round result visible')],
  ] as const;

  return (
    <>
      <Title order={2}>{i18n._t('Stream control')}</Title>
      {error && (
        <Alert color='red' role='alert'>
          {error}
        </Alert>
      )}
      <Anchor href={`${env.urls.forseti}/event/${eventId}/observe`}>
        {i18n._t('Observed tables')}
      </Anchor>
      <Paper withBorder p='md'>
        <Stack>
          <Select
            label={i18n._t('Game for the stream')}
            data={options}
            value={selection?.sessionHash ?? null}
            data-testid='stream-table-select'
            placeholder={tables.length ? undefined : i18n._t('No tables available')}
            searchable
            clearable
            allowDeselect={false}
            onChange={selectTable}
          />
          {!!sessionHash && !selection && (
            <Text>{i18n._t('The last selected table is no longer available for selection')}</Text>
          )}
          {!!sessionHash && (
            <Button variant='subtle' onClick={() => selectTable(null)}>
              {i18n._t('Clear selected table')}
            </Button>
          )}
          <Button variant='subtle' onClick={() => setRefresh((value) => value + 1)}>
            {i18n._t('Refresh tables')}
          </Button>
        </Stack>
      </Paper>
      <Paper withBorder p='md'>
        <Stack>
          <Title order={3}>{i18n._t('Overlay settings')}</Title>
          <div className='stream-settings-grid'>
            <Select
              label={i18n._t('Camera layout')}
              value={settings.twoCameraLayout ? 'two' : 'four'}
              data={[
                { value: 'four', label: i18n._t('4 cameras') },
                { value: 'two', label: i18n._t('2 cameras') },
              ]}
              allowDeselect={false}
              onChange={(value) => {
                if (value) change(() => ({ twoCameraLayout: value === 'two' }));
              }}
            />
            <NumberInput
              label={i18n._t('Opacity (%)')}
              min={0}
              max={100}
              clampBehavior='strict'
              allowDecimal={false}
              value={settings.opacity}
              onChange={(value) => {
                if (typeof value === 'number') change(() => ({ opacity: value }));
              }}
            />
            <NumberInput
              label={i18n._t('Result display duration (seconds)')}
              min={0}
              max={60}
              clampBehavior='strict'
              allowDecimal={false}
              value={settings.resultTimeoutSeconds}
              onChange={(value) => {
                if (typeof value === 'number') change(() => ({ resultTimeoutSeconds: value }));
              }}
            />
            {toggles.map(([key, label]) => (
              <Checkbox
                key={key}
                className='stream-settings-toggle'
                label={label}
                checked={settings[key]}
                onChange={(event) => change(() => ({ [key]: event.currentTarget.checked }))}
              />
            ))}
            {selection && sessionHash === control.sessionHash && (
              <>
                <div className='stream-settings-wide'>
                  <div className='stream-dora-selected' aria-live='polite'>
                    {settings.doraTiles.map((id, index) => {
                      const tile = streamTiles[id - 1];
                      const name = `${i18n._t('Remove tile')}: ${tile.label}`;
                      return (
                        <button
                          key={index}
                          type='button'
                          className='stream-dora-tile'
                          aria-label={name}
                          title={name}
                          onClick={() =>
                            change((current) => ({
                              doraTiles: current.doraTiles.filter((_, n) => n !== index),
                            }))
                          }
                        >
                          <img src={tile.image} alt='' />
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className='stream-dora-palette'
                    role='group'
                    aria-label={i18n._t('Add dora tile')}
                  >
                    {doraPalette.map(({ id, label, image }) => (
                      <button
                        key={id}
                        type='button'
                        className='stream-dora-tile'
                        aria-label={label}
                        title={label}
                        disabled={!canAddDoraTile(settings.doraTiles, id)}
                        onClick={() =>
                          change((current) =>
                            canAddDoraTile(current.doraTiles, id)
                              ? { doraTiles: [...current.doraTiles, id] }
                              : {}
                          )
                        }
                      >
                        <img src={image} alt='' />
                      </button>
                    ))}
                  </div>
                </div>
                <div className='stream-settings-wide stream-player-grid'>
                  {seatRows.map((row, rowIndex) => (
                    <Fragment key={row[0]}>
                      {rowIndex === 1 && players.length >= 3 && (
                        <ActionIcon
                          className='stream-player-rotate'
                          variant='light'
                          size='lg'
                          aria-label={rotateLabel}
                          title={rotateLabel}
                          onClick={() =>
                            change((current) =>
                              rotateStreamSeatsCounterclockwise(current, players.length)
                            )
                          }
                        >
                          <IconRotate size={18} />
                        </ActionIcon>
                      )}
                      <div className='stream-player-row'>
                        {row.map((position) => {
                          const player = playersByPosition.get(position);
                          return player ? (
                            <Checkbox
                              key={position}
                              className='stream-player-seat'
                              label={`${i18n._t('Riichi')} · ${player.title}`}
                              checked={settings.riichiPlayerIds.includes(player.id)}
                              onChange={(event) =>
                                change((current) => ({
                                  riichiPlayerIds: event.currentTarget.checked
                                    ? [...current.riichiPlayerIds, player.id]
                                    : current.riichiPlayerIds.filter((id) => id !== player.id),
                                }))
                              }
                            />
                          ) : (
                            <div key={position} />
                          );
                        })}
                      </div>
                    </Fragment>
                  ))}
                </div>
              </>
            )}
          </div>
        </Stack>
      </Paper>
      {link ? (
        <Paper withBorder p='md'>
          <Stack>
            <TextInput
              label={i18n._t('OBS browser source URL')}
              readOnly
              ref={obsUrlInput}
              value={link}
              data-testid='stream-obs-url'
            />
            <Group>
              <Button variant='default' onClick={() => void copyObsLink()}>
                {copiedLink === link ? i18n._t('Copied') : i18n._t('Copy URL')}
              </Button>
              <Button component='a' href={link} target='_blank' rel='noreferrer' variant='default'>
                {i18n._t('Preview overlay')}
              </Button>
              <Button
                variant='subtle'
                disabled={busy}
                onClick={() => apply((current) => current, true)}
              >
                {i18n._t('Replace OBS link')}
              </Button>
            </Group>
          </Stack>
        </Paper>
      ) : (
        <Button variant='default' disabled={busy} onClick={() => apply((current) => current)}>
          {i18n._t('Create OBS link')}
        </Button>
      )}
    </>
  );
}
