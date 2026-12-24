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

import { EventEntity } from './Event.entity.js';

@Entity({ tableName: 'player_history' })
@Index({ properties: ['event'] })
export class PlayerHistoryEntity {
  @PrimaryKey()
  id!: number;

  @Property({ fieldName: 'player_id' })
  playerId!: number;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @Property({ fieldName: 'session_id' })
  sessionId!: number;

  @Property({ fieldName: 'avg_place', type: 'float' })
  avgPlace!: number;

  @Property({ fieldName: 'chips', nullable: true })
  chips?: number;

  @Property({ fieldName: 'games_played' })
  gamesPlayed!: number;

  @Property({ fieldName: 'rating', type: 'double' })
  rating!: number;

  // Calculated fields not saved to DB
  avgScore?: number;
  playerTitle?: string;
  playerTenhouId?: string;
  playerRoninId?: string;
  playerTeamName?: string | null;
  playerHasAvatar?: boolean;
  playerLastUpdate?: string;
  penaltiesAmount?: number;
  penaltiesCount?: number;

  clone(): PlayerHistoryEntity {
    const cloned = new PlayerHistoryEntity();
    cloned.id = this.id;
    cloned.playerId = this.playerId;
    cloned.event = this.event;
    cloned.sessionId = this.sessionId;
    cloned.avgPlace = this.avgPlace;
    cloned.chips = this.chips;
    cloned.gamesPlayed = this.gamesPlayed;
    cloned.rating = this.rating;
    cloned.avgScore = this.avgScore;
    cloned.playerTitle = this.playerTitle;
    cloned.playerTenhouId = this.playerTenhouId;
    cloned.playerRoninId = this.playerRoninId;
    cloned.playerTeamName = this.playerTeamName;
    cloned.playerHasAvatar = this.playerHasAvatar;
    cloned.playerLastUpdate = this.playerLastUpdate;
    cloned.penaltiesAmount = this.penaltiesAmount;
    cloned.penaltiesCount = this.penaltiesCount;
    return cloned;
  }
}
