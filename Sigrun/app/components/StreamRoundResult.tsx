import { useEffect, useState } from 'react';
import { RoundOutcome, type RoundState } from 'tsclients/proto/atoms.pb';
import type { StreamTable, StreamVisualSettings } from 'tsclients/proto/mimir.pb';
import honbaStick from '../../assets/img/honba-stick.svg';
import riichiStick from '../../assets/img/riichi-stick.svg';
import { makeHanFu, makeYaku } from '../helpers/gameLog';
import { makeRound } from '../helpers/round';
import { formatStreamScore, getStreamRoundScores } from '../helpers/streamRoundResult';
import { yakuNameMap } from '../helpers/yaku';
import { useI18n } from '../hooks/i18n';

export function StreamRoundResult({
  round,
  table,
  startPoints,
  settings,
  remainingMs,
}: {
  round: RoundState;
  table: StreamTable;
  startPoints: number;
  settings: StreamVisualSettings;
  remainingMs?: number;
}) {
  const i18n = useI18n();
  const [expired, setExpired] = useState(false);
  const { forceShowResults, fullScore, scoreFromZero } = settings;

  useEffect(() => {
    if (forceShowResults || !remainingMs) return;
    const timer = setTimeout(() => setExpired(true), remainingMs);
    return () => clearTimeout(timer);
  }, [forceShowResults, remainingMs]);

  if (!forceShowResults && (expired || remainingMs === 0)) return null;

  const outcomes: Partial<Record<RoundOutcome, string>> = {
    [RoundOutcome.ROUND_OUTCOME_RON]: i18n._t('Ron'),
    [RoundOutcome.ROUND_OUTCOME_MULTIRON]: i18n._t('Multiple ron'),
    [RoundOutcome.ROUND_OUTCOME_TSUMO]: i18n._t('Tsumo'),
    [RoundOutcome.ROUND_OUTCOME_DRAW]: i18n._t('Exhaustive draw'),
    [RoundOutcome.ROUND_OUTCOME_ABORT]: i18n._t('Abortive draw'),
    [RoundOutcome.ROUND_OUTCOME_CHOMBO]: i18n._t('Chombo'),
    [RoundOutcome.ROUND_OUTCOME_NAGASHI]: i18n._t('Nagashi mangan'),
  };
  const rows = getStreamRoundScores(round, table.players);
  const names = new Map(table.players.map(({ id, title }) => [id, title]));
  const result = round.round;
  const winners = result?.ron
    ? [result.ron]
    : result?.tsumo
      ? [result.tsumo]
      : (result?.multiron?.wins ?? []);
  const loser = names.get(result?.ron?.loserId ?? result?.multiron?.loserId ?? 0);
  const yakuNames = yakuNameMap(i18n);
  const points = (score: number) => formatStreamScore(score, fullScore);
  const signedPoints = (score: number) => `${score > 0 ? '+' : ''}${points(score)}`;
  const startingPoints = scoreFromZero ? startPoints : 0;
  const participants = result?.draw?.tempai ?? result?.chombo?.loserIds ?? result?.nagashi?.nagashi;

  return (
    <section className='stream-overlay-result' aria-label={i18n._t('Last round')}>
      <header className='stream-overlay-result-heading'>
        <span>{makeRound(round.roundIndex, table.players.length)}</span>
        <span className='stream-overlay-counter'>
          <img src={honbaStick} width={12} height={30} alt={i18n._t('Honba')} />
          {round.honba}
        </span>
        <span className='stream-overlay-counter'>
          <img src={riichiStick} width={12} height={30} alt={i18n._t('Riichi')} />
          {round.riichi}
        </span>
        <strong>{outcomes[round.outcome] ?? i18n._t('Last round')}</strong>
      </header>
      {winners.map((win) => {
        const payments = round.payments?.direct.filter(({ to }) => to === win.winnerId);
        const handPoints = payments?.length
          ? payments.reduce((total, { amount }) => total + amount, 0)
          : undefined;
        const yaku = makeYaku(
          win.yaku,
          win.dora + win.uradora + win.kandora + win.kanuradora,
          i18n,
          yakuNames
        );
        return (
          <div className='stream-overlay-result-hand' key={win.winnerId}>
            <strong>
              {names.get(win.winnerId)}
              {loser && ` ← ${loser}`}
            </strong>
            <div>
              {win.openHand ? i18n._t('Open hand') : i18n._t('Closed hand')}
              {yaku && ` · ${yaku}`}
            </div>
            <div>
              {makeHanFu(win.han, win.fu, i18n)}
              {handPoints !== undefined &&
                ` · ${i18n._t('Hand payment: %1', [points(handPoints)])}`}
            </div>
          </div>
        );
      })}
      {!!participants?.length && <div>{participants.map((id) => names.get(id)).join(', ')}</div>}
      {!!rows.length && (
        <table className='stream-overlay-result-scores'>
          <thead>
            <tr>
              <th scope='col'>{i18n._t('Player')}</th>
              <th scope='col'>{i18n._t('Before')}</th>
              <th scope='col'>{i18n._t('Change')}</th>
              <th scope='col'>{i18n._t('After')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, title, wind, place, placeChange, before, delta, after }) => (
              <tr key={id} data-player-id={id}>
                <th scope='row'>
                  {place}. {wind} {title}
                  {!!placeChange && (
                    <small data-sign={Math.sign(placeChange)}>
                      {' '}
                      {placeChange > 0 ? '+' : ''}
                      {placeChange}
                    </small>
                  )}
                </th>
                <td>{before === undefined ? '—' : points(before - startingPoints)}</td>
                <td data-sign={delta === undefined ? undefined : Math.sign(delta)}>
                  {delta === undefined ? '—' : signedPoints(delta)}
                </td>
                <td>
                  <strong>{points(after - startingPoints)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
