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

type PlayerStatsData = Partial<{
  ratingHistory: number[];
  scoreHistoryOrder: number[];
  scoreHistory: Record<
    number, // session id
    Array<{
      sessionHash: string;
      eventId: number;
      title: string;
      hasAvatar: boolean;
      lastUpdate: string;
      playerId: number;
      score: number;
      ratingDelta: number;
      place: number;
      chips?: number;
    }>
  >;
  playersInfo: Array<{
    id: number;
    title: string;
    hasAvatar: boolean;
    lastUpdate: string;
    tenhouId?: string;
    roninId?: string;
  }>;
  placesSummary: Record<number, number>;
  totalPlayedGames: number;
  totalPlayedRounds: number;
  winSummary: {
    ron: number;
    tsumo: number;
    chombo: number;
    feed: number;
    tsumofeed: number;
    winsWithOpen: number;
    winsWithRiichi: number;
    winsWithDama: number;
    unforcedFeedToOpen: number;
    unforcedFeedToRiichi: number;
    unforcedFeedToDama: number;
    draw: number;
    drawTempai: number;
    pointsWon: number;
    pointsLostRon: number;
    pointsLostTsumo: number;
  };
  handsValueSummary: Record<number, number>;
  yakuSummary: Record<number, number>;
  riichiSummary: {
    riichiWon: number;
    riichiLost: number;
    feedUnderRiichi: number;
  };
  doraStat: { count: number; average: number };
  lastUpdate: string;
}>;

@Entity({ tableName: 'player_stats' })
@Index({ properties: ['event', 'playerId'] })
export class PlayerStatsEntity {
  @PrimaryKey()
  id!: number;

  @Property({ fieldName: 'player_id' })
  playerId!: number;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @Property({ type: 'json', comment: 'stats precalculated data' })
  data!: PlayerStatsData;

  @Property({
    fieldName: 'last_update',
    type: 'string',
    columnType: 'timestamp',
    nullable: true,
  })
  lastUpdate?: string;
}
