import { Entity, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/decorators/legacy';
import type { StreamVisualSettings } from 'tsclients/proto/mimir.pb.js';
import { SessionEntity } from './Session.entity.js';

@Entity({ tableName: 'event_stream' })
@Unique({ name: 'event_stream_event_read_key_unique', properties: ['eventId', 'readKey'] })
export class EventStreamEntity {
  @PrimaryKey({ fieldName: 'event_id' })
  eventId!: number;

  @PrimaryKey({ fieldName: 'person_id' })
  personId!: number;

  @ManyToOne({
    entity: () => SessionEntity,
    fieldName: 'session_id',
    nullable: true,
    deleteRule: 'set null',
  })
  session!: SessionEntity | null;

  @Property({ fieldName: 'read_key', type: 'uuid' })
  readKey!: string;

  @Property({ type: 'json' })
  settings!: StreamVisualSettings;

  @Property()
  revision!: number;

  @Property({ fieldName: 'round_id' })
  roundId!: number;
}
