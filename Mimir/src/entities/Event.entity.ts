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

import { Check, Embedded, Entity, Index, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { OptionalProps } from '@mikro-orm/postgresql';

import { RulesetEntity } from './Ruleset.entity.js';
import {
  PlatformType,
  TournamentGamesStatus,
  WindShuffleMode,
  type TournamentPrize,
} from 'tsclients/proto/atoms.pb.js';

@Entity({ tableName: 'event' })
@Index({ properties: ['finished'] })
@Index({ properties: ['lobbyId'] })
@Index({ properties: ['title'] })
export class EventEntity {
  [OptionalProps]?: 'spectatorDelaySeconds' | 'freeParticipation' | 'tournamentPrizes';
  @PrimaryKey()
  id!: number;

  @Property({ fieldName: 'title' })
  title!: string;

  @Property({ fieldName: 'description', type: 'text' })
  description!: string;

  @Property({
    fieldName: 'start_time',
    type: 'string',
    columnType: 'timestamp',
    nullable: true,
  })
  startTime?: string;

  @Property({
    fieldName: 'end_time',
    type: 'string',
    columnType: 'timestamp',
    nullable: true,
  })
  endTime?: string;

  @Property({
    fieldName: 'game_duration',
    comment: 'for timer, duration in seconds',
    nullable: true,
  })
  gameDuration?: number;

  @Property({
    fieldName: 'last_timer',
    comment: 'for timer, unix datetime of last started timer',
    nullable: true,
  })
  lastTimer?: number;

  @Property({ fieldName: 'is_online' })
  isOnline!: number;

  @Property({ fieldName: 'is_team' })
  isTeam!: number;

  @Property({ fieldName: 'sync_start' })
  syncStart!: number;

  @Property({ fieldName: 'sync_end' })
  syncEnd!: number;

  @Property({ fieldName: 'auto_seating' })
  autoSeating!: number;

  @Property({ fieldName: 'use_timer' })
  useTimer!: number;

  @Property({ fieldName: 'use_penalty' })
  usePenalty!: number;

  @Property({ fieldName: 'allow_player_append' })
  allowPlayerAppend!: number;

  @Property({ fieldName: 'stat_host', comment: 'host of statistics frontend' })
  statHost!: string;

  @Property({
    fieldName: 'lobby_id',
    comment: 'tenhou lobby id for online events',
    nullable: true,
  })
  lobbyId?: number;

  @Property({ fieldName: 'tournament_prizes', type: 'json' })
  tournamentPrizes: TournamentPrize[] = [];

  @Property({ fieldName: 'free_participation', default: false })
  freeParticipation = false;

  @Property({ fieldName: 'spectator_delay_seconds', type: 'integer', default: 300 })
  @Check({
    name: 'event_spectator_delay_range',
    expression: '(spectator_delay_seconds >= 0) AND (spectator_delay_seconds <= 900)',
  })
  spectatorDelaySeconds = 300;

  @Embedded({
    entity: () => RulesetEntity,
    nullable: true,
    object: true,
    fieldName: 'ruleset_config',
  })
  ruleset!: RulesetEntity;

  @Property({ fieldName: 'timezone' })
  timezone!: string;

  @Property({ fieldName: 'series_length' })
  seriesLength!: number;

  @Property({ fieldName: 'games_status', type: 'varchar', nullable: true })
  gamesStatus?: TournamentGamesStatus;

  @Property({ fieldName: 'hide_results' })
  hideResults!: number;

  @Property({ fieldName: 'hide_achievements' })
  hideAchievements!: number;

  @Property({ fieldName: 'is_prescripted' })
  isPrescripted!: number;

  @Property({ fieldName: 'min_games_count' })
  minGamesCount!: number;

  @Property({ fieldName: 'finished' })
  finished!: number;

  @Property({ fieldName: 'is_listed' })
  isListed!: number;

  @Property({ fieldName: 'online_platform', type: 'varchar', nullable: true })
  onlinePlatform?: PlatformType;

  @Property({ fieldName: 'allow_view_other_tables' })
  allowViewOtherTables!: number;

  @Property({ fieldName: 'allow_manual_add_replay' })
  allowManualAddReplay!: number;

  @Property({ fieldName: 'wind_shuffle_mode', type: 'varchar', nullable: true })
  windShuffleMode?: WindShuffleMode;
}
