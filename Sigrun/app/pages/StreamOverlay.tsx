import { type CSSProperties, useEffect, useState } from 'react';
import { SessionStatus } from 'tsclients/proto/atoms.pb';
import { type EventsGetStreamSnapshotResponse, GetStreamSnapshot } from 'tsclients/proto/mimir.pb';
import { streamTiles } from '../../../Common/assets/stream-tiles/tiles';
import honbaStick from '../../assets/img/honba-stick.svg';
import playerRiichiStick from '../../assets/img/player-riichi-stick.svg';
import riichiStick from '../../assets/img/riichi-stick.svg';
import { StreamRoundResult } from '../components/StreamRoundResult';
import { env } from '../env';
import { makeRound } from '../helpers/round';
import { formatStreamScore } from '../helpers/streamRoundResult';
import { getStreamSeatPosition } from '../helpers/streamSeats';
import { useApi } from '../hooks/api';
import { useI18n } from '../hooks/i18n';
import { useStorage } from '../hooks/storage';
import './StreamOverlay.css';

const winds = ['東', '南', '西', '北'];

export function StreamOverlay({ params }: { params: { eventId: string } }) {
  return <Overlay key={params.eventId} eventId={Number(params.eventId)} />;
}

function Overlay({ eventId }: { eventId: number }) {
  const i18n = useI18n();
  const api = useApi();
  const personId = useStorage().getPersonId();
  const [snapshot, setSnapshot] = useState<EventsGetStreamSnapshotResponse>();

  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    let readKey = window.location.hash.slice(1);
    if ((!readKey && !personId) || !Number.isInteger(eventId) || eventId <= 0) return;
    async function read() {
      try {
        if (!readKey) readKey = (await api.getStreamControl(eventId)).readKey;
        if (!active || !readKey) return;
        const next = await GetStreamSnapshot(
          { eventId, readKey },
          { baseURL: env.urls.mimir, prefix: '/v2' }
        );
        if (active) setSnapshot(next);
      } catch (error) {
        if (
          active &&
          error &&
          typeof error === 'object' &&
          'code' in error &&
          (error.code === 'not_found' || error.code === 'permission_denied')
        )
          setSnapshot(undefined);
      } finally {
        if (active) timeout = setTimeout(read, 2000);
      }
    }
    void read();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [api, eventId, personId]);

  const { view, settings, lastRound, roundId, resultRemainingMs } = snapshot ?? {};
  if (!view?.table || !view.state || !settings) return <main className='stream-overlay' />;
  const { table, state, timer } = view;
  const seatCount = table.players.length;
  const dealerPosition = table.players.findIndex((player) => player.id === state.dealer);
  const finished = state.finished || view.status === SessionStatus.SESSION_STATUS_FINISHED;
  const isPrefinished = view.status === SessionStatus.SESSION_STATUS_PREFINISHED;
  const showFinal = finished || isPrefinished;
  const manualRiichi = new Set(settings.riichiPlayerIds);
  const doraLabel = settings.doraIndicators ? i18n._t('Dora indicators') : i18n._t('Dora');
  const players = table.players
    .map((player, index) => ({
      player,
      position: getStreamSeatPosition(index, seatCount, settings),
      wind: winds[(index - Math.max(0, dealerPosition) + seatCount) % seatCount],
    }))
    .sort((a, b) => a.position - b.position);

  return (
    <main
      className='stream-overlay'
      data-camera-layout={settings.twoCameraLayout ? 'two' : 'four'}
      style={{ '--stream-surface-opacity': settings.opacity / 100 } as CSSProperties}
    >
      <div className='stream-overlay-center'>
        <div className='stream-overlay-status'>
          <div className='stream-overlay-scoreboard'>
            <span
              className='stream-overlay-round'
              title={showFinal ? i18n._t('Game finished') : i18n._t('Round %1', [state.roundIndex])}
            >
              {showFinal ? 'FIN' : makeRound(state.roundIndex, seatCount)}
            </span>
            <span className='stream-overlay-counter'>
              <img src={honbaStick} width={12} height={30} alt={i18n._t('Honba')} />
              {state.honbaCount}
            </span>
            <span className='stream-overlay-counter'>
              <img src={riichiStick} width={12} height={30} alt={i18n._t('Riichi')} />
              {state.riichiCount + manualRiichi.size}
            </span>
            {settings.doraTiles.length > 0 && (
              <div className='stream-overlay-dora' role='group' aria-label={doraLabel}>
                <div className='stream-overlay-dora-tiles'>
                  {settings.doraTiles.map((id, index) => {
                    const tile = streamTiles[id - 1];
                    if (!tile?.image) return null;
                    return (
                      <img
                        key={index}
                        className='stream-overlay-tile'
                        src={tile.image}
                        alt={tile.label}
                        width={30}
                        height={40}
                      />
                    );
                  })}
                </div>
                {!settings.doraIndicators && (
                  <span className='stream-overlay-dora-label' aria-hidden>
                    {doraLabel}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className='stream-overlay-details'>
            <strong>
              {table.tableIndex != null ? i18n._t('Table %1', [table.tableIndex]) : i18n._t('Game')}
            </strong>
            {table.planned && !showFinal && <span>{i18n._t('Planned game')}</span>}
            {timer?.started && !timer.finished && !finished && (
              <span>
                {Math.floor(Math.max(0, timer.timeRemaining) / 60)}:
                {String(Math.max(0, timer.timeRemaining) % 60).padStart(2, '0')}
              </span>
            )}
          </div>
        </div>
        {lastRound && (settings.showResults || settings.forceShowResults) && (
          <StreamRoundResult
            key={`${table.sessionHash}/${roundId}/${settings.resultTimeoutSeconds}`}
            round={lastRound}
            table={table}
            startPoints={view.startPoints}
            settings={settings}
            remainingMs={resultRemainingMs ?? undefined}
          />
        )}
      </div>
      <div className='stream-overlay-players'>
        {players.map(({ player, wind, position }) => {
          const riichi = manualRiichi.has(player.id);
          const score =
            player.score - (settings.scoreFromZero ? view.startPoints : 0) - (riichi ? 1000 : 0);
          return (
            <div
              key={player.id}
              className='stream-overlay-player'
              data-seat={position}
              data-riichi={riichi}
            >
              <span className='stream-overlay-wind'>{wind}</span>
              <span className='stream-overlay-name' title={player.title}>
                {player.title}
              </span>
              <strong>{formatStreamScore(score, settings.fullScore)}</strong>
              {riichi && (
                <img
                  className='stream-overlay-player-riichi'
                  src={playerRiichiStick}
                  width={90}
                  height={10}
                  alt={i18n._t('Riichi')}
                />
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
