import { Entity, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/decorators/legacy';
import { EventEntity } from './Event.entity.js';
import type { PantheonTournamentTable } from 'tsclients/proto/mimir.pb.js';

@Entity({ tableName: 'pantheon_tournament' })
export class PantheonTournamentEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id', deleteRule: 'cascade' })
  @Unique()
  event!: EventEntity;

  @Property({ fieldName: 'seating_id' })
  seatingId!: string;

  @Property()
  phase!: string;

  @Property({ type: 'double', fieldName: 'ready_deadline' })
  readyDeadline = 0;

  @Property({ type: 'json' })
  tables: PantheonTournamentTable[] = [];

  @Property({ type: 'json', fieldName: 'ready_players' })
  readyPlayers: number[] = [];

  @Property({ fieldName: 'dispatch_owner' })
  dispatchOwner = '';

  @Property({ type: 'double', fieldName: 'dispatch_until' })
  dispatchUntil = 0;

  @Property({ fieldName: 'start_notified' })
  startNotified = false;

  @Property({ type: 'json', fieldName: 'disconnected_players' })
  disconnectedPlayers: string[] = [];
}
