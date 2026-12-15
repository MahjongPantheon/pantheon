import { Entity, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/decorators/legacy';
import { SessionEntity } from './Session.entity.js';

@Entity({ tableName: 'pantheon_session_history' })
export class PantheonSessionHistoryEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({
    fieldName: 'session_id',
    deleteRule: 'cascade',
    updateRule: 'no action',
    foreignKeyName: 'pantheon_session_history_session_id_fkey',
  })
  @Unique({ name: 'pantheon_session_history_session_id_key' })
  session!: SessionEntity;

  @Property({ type: 'text' })
  history!: string;
}
