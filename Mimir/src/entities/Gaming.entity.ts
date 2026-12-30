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

import { Entity, Index, ManyToOne, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import type { OnlineRank, OnlineRatingChange } from 'tsclients/proto/frey.pb.js';
import {
  emptyGamingCounters,
  type GamingCounters,
  type GamingWin,
} from '../../../Common/gaming/model.js';

@Entity({ tableName: 'gaming_player' })
export class GamingPlayerEntity {
  @PrimaryKey({ autoincrement: false }) playerId!: number;
  @Property() points = 0;
  @Property({ type: 'string', length: 16 }) rank: OnlineRank = 'NOVICE';
  @Property({ type: 'json' }) counters: GamingCounters = emptyGamingCounters();
}

@Entity({ tableName: 'gaming_session' })
export class GamingSessionEntity {
  @PrimaryKey({ type: 'string', length: 128 }) matchId!: string;
  @Property({ type: 'string', length: 64 }) fingerprint!: string;
  @Property({ type: 'json' }) changes!: OnlineRatingChange[];
  @Property() finishedAt!: Date;
}

@Entity({ tableName: 'gaming_session_player' })
@Index({
  name: 'gaming_session_player_timeline',
  columns: [
    { name: 'playerId' },
    { name: 'finishedAt', sort: 'DESC' },
    { name: 'matchId', sort: 'DESC' },
  ],
})
export class GamingSessionPlayerEntity {
  @Property({ default: false }) friendly = false;
  @Property({ default: false }) practice = false;
  @ManyToOne(() => GamingSessionEntity, {
    primary: true,
    mapToPk: true,
    fieldName: 'match_id',
    deleteRule: 'no action',
    updateRule: 'no action',
    foreignKeyName: 'gaming_session_player_match_id_fkey',
  })
  matchId!: string;
  @ManyToOne(() => GamingPlayerEntity, {
    primary: true,
    mapToPk: true,
    fieldName: 'player_id',
    deleteRule: 'no action',
    updateRule: 'no action',
    foreignKeyName: 'gaming_session_player_player_id_fkey',
  })
  playerId!: number;
  @Property() finishedAt!: Date;
  @Property() place!: number;
  @Property() score!: number;
  @Property({ type: 'json' }) wins!: GamingWin[];
}

@Entity({ tableName: 'gaming_achievement' })
export class GamingAchievementEntity {
  @ManyToOne(() => GamingPlayerEntity, {
    primary: true,
    mapToPk: true,
    fieldName: 'player_id',
    deleteRule: 'no action',
    updateRule: 'no action',
    foreignKeyName: 'gaming_achievement_player_id_fkey',
  })
  playerId!: number;
  @PrimaryKey({ type: 'string', length: 64 }) achievementId!: string;
  @Property() unlockedAt!: Date;
  @Property({ type: 'Date', nullable: true }) claimedAt?: Date;
}
