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

import { TwirpError } from 'twirpscript';
import { RoundOutcome, SessionStatus } from 'tsclients/proto/atoms.pb.js';
import type {
  AnnualGameReportPayload,
  AnnualGameReportResponse,
  AnnualGameStatistics,
} from 'tsclients/proto/mimir.pb.js';
import { Model } from './Model.js';

const outcomes = {
  chombo: RoundOutcome.ROUND_OUTCOME_CHOMBO,
  draws: RoundOutcome.ROUND_OUTCOME_DRAW,
  abortive: RoundOutcome.ROUND_OUTCOME_ABORT,
  multiron: RoundOutcome.ROUND_OUTCOME_MULTIRON,
  nagashi: RoundOutcome.ROUND_OUTCOME_NAGASHI,
  ron: RoundOutcome.ROUND_OUTCOME_RON,
  tsumo: RoundOutcome.ROUND_OUTCOME_TSUMO,
};

export class AnnualReportModel extends Model {
  async report({ startYear, endYear }: AnnualGameReportPayload): Promise<AnnualGameReportResponse> {
    const { personId, authToken } = this.repo.meta;
    if (
      !personId ||
      !authToken ||
      !(await this.repo.frey.QuickAuthorize({ personId, authToken })).authSuccess ||
      !(await this.repo.frey.GetSuperadminFlag({ personId })).isAdmin
    )
      throw new TwirpError({ code: 'permission_denied', msg: 'Superadmin credentials required' });
    const generatedAt = new Date().toISOString();
    if (
      !Number.isInteger(startYear) ||
      !Number.isInteger(endYear) ||
      startYear < 2000 ||
      endYear > new Date(generatedAt).getUTCFullYear() ||
      endYear < startYear ||
      endYear - startYear >= 10
    )
      throw new TwirpError({
        code: 'invalid_argument',
        msg: 'Choose between 1 and 10 years, from 2000 through the current year',
      });
    const lower = `${startYear}-01-01 00:00:00`;
    const upper =
      endYear === new Date(generatedAt).getUTCFullYear()
        ? generatedAt
        : `${endYear + 1}-01-01 00:00:00`;
    // One PostgreSQL statement gives all counters the same database snapshot.
    // Aggregate rounds directly: joining hands would multiply multiron/chombo rows.
    const rows = await this.repo.em.execute<
      Array<AnnualGameStatistics & { undatedEvents: number }>
    >(
      `
      with years as (select generate_series(?::int, ?::int) as year),
      event_dates as (
        select e.id, e.sync_start, e.is_online,
          coalesce(e.start_time, min(s.start_date)) as started
        from event e left join session s on s.event_id = e.id and s.status in (?, ?, ?)
        group by e.id
      ), event_counts as (
        select extract(year from started)::int as year, count(*)::int as events,
          count(*) filter (where sync_start = 1)::int as tournaments,
          count(*) filter (where is_online = 1)::int as "onlineEvents"
        from event_dates where started >= ?::timestamp and started < ?::timestamp
        group by 1
      ), completed as (
        select id, extract(year from end_date)::int as year from session
        where status = ? and end_date >= ?::timestamp and end_date < ?::timestamp
      ), game_counts as (
        select year, count(*)::int as games from completed group by year
      ), round_counts as (
        select c.year, count(*)::int as rounds,
          ${Object.keys(outcomes)
            .map((field) => `count(*) filter (where r.outcome = ?)::int as "${field}"`)
            .join(',')}
        from completed c join round r on r.session_id = c.id group by c.year
      ), standalone_counts as (
        select extract(year from finished_at at time zone 'UTC')::int as year,
          count(*)::int as "standaloneGames"
        from gaming_session
        where finished_at >= (?::timestamp at time zone 'UTC')
          and finished_at < (?::timestamp at time zone 'UTC') group by 1
      )
      select y.year, coalesce(e.events, 0) as events, coalesce(e.tournaments, 0) as tournaments,
        coalesce(e."onlineEvents", 0) as "onlineEvents", coalesce(g.games, 0) as games,
        coalesce(r.rounds, 0) as rounds,
        ${Object.keys(outcomes)
          .map((field) => `coalesce(r."${field}", 0) as "${field}"`)
          .join(',')},
        coalesce(s."standaloneGames", 0) as "standaloneGames",
        (select count(*)::int from event_dates where started is null) as "undatedEvents"
      from years y left join event_counts e using (year) left join game_counts g using (year)
        left join round_counts r using (year) left join standalone_counts s using (year)
      order by y.year
    `,
      [
        startYear,
        endYear,
        SessionStatus.SESSION_STATUS_FINISHED,
        SessionStatus.SESSION_STATUS_INPROGRESS,
        SessionStatus.SESSION_STATUS_PREFINISHED,
        lower,
        upper,
        SessionStatus.SESSION_STATUS_FINISHED,
        lower,
        upper,
        ...Object.values(outcomes),
        lower,
        upper,
      ]
    );
    return {
      years: rows.map(({ undatedEvents: _undatedEvents, ...year }) => year),
      undatedEvents: rows[0].undatedEvents,
      generatedAt,
    };
  }
}
