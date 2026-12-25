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

import { ConfigService } from './services/Config.js';
import {
  GamingPlayerEntity,
  GamingSessionEntity,
  GamingSessionPlayerEntity,
  GamingAchievementEntity,
} from './entities/Gaming.entity.js';
import { defineConfig, PostgreSqlDriver } from '@mikro-orm/postgresql';
import { AchievementsEntity } from './entities/Achievements.entity.js';
import { TournamentPrizeEntity } from './entities/TournamentPrize.entity.js';
import { EventEntity } from './entities/Event.entity.js';
import { EventPrescriptEntity } from './entities/EventPrescript.entity.js';
import { EventRegisteredPlayersEntity } from './entities/EventRegisteredPlayers.entity.js';
import { HandEntity } from './entities/Hand.entity.js';
import { JobsQueueEntity } from './entities/JobsQueue.entity.js';
import { PenaltyEntity } from './entities/Penalty.entity.js';
import { RefereeNoteEntity } from './entities/RefereeNote.entity.js';
import { PlayerHistoryEntity } from './entities/PlayerHistory.entity.js';
import { PlayerStatsEntity } from './entities/PlayerStats.entity.js';
import { RoundEntity } from './entities/Round.entity.js';
import { RpcOperationEntity } from './entities/RpcOperation.entity.js';
import { RulesetEntity } from './entities/Ruleset.entity.js';
import { SessionEntity } from './entities/Session.entity.js';
import { SessionPlayerEntity } from './entities/SessionPlayer.entity.js';
import { SessionResultsEntity } from './entities/SessionResults.entity.js';
import { SessionStateEntity } from './entities/SessionState.entity.js';
import { PantheonSessionHistoryEntity } from './entities/PantheonSessionHistory.entity.js';
import { PantheonTournamentEntity } from './entities/PantheonTournament.entity.js';
import { TournamentChangeSubscriber } from './middleware/tournamentChanges.js';

const config = new ConfigService();

export const createBaseConfig = () =>
  ({
    driver: PostgreSqlDriver,
    dbName: config.test ? 'mimir2_unit' : config.db.dbname,
    user: config.db.username,
    password: config.db.password,
    host: config.db.host,
    port: config.db.port,
    implicitTransactions: false,
    subscribers: [new TournamentChangeSubscriber()],
    // Keep discovery and model queries on the same entity classes in the bundled server.
    entities: [
      GamingPlayerEntity,
      GamingSessionEntity,
      GamingSessionPlayerEntity,
      GamingAchievementEntity,
      AchievementsEntity,
      EventEntity,
      TournamentPrizeEntity,
      EventPrescriptEntity,
      EventRegisteredPlayersEntity,
      HandEntity,
      JobsQueueEntity,
      PenaltyEntity,
      RefereeNoteEntity,
      PlayerHistoryEntity,
      PlayerStatsEntity,
      RoundEntity,
      RpcOperationEntity,
      RulesetEntity,
      SessionEntity,
      SessionPlayerEntity,
      SessionResultsEntity,
      SessionStateEntity,
      PantheonSessionHistoryEntity,
      PantheonTournamentEntity,
    ],
    // enable debug mode to log SQL queries and discovery information
    debug: false,
    dynamicImportProvider: (id: string) => import(id),
  }) satisfies Parameters<typeof defineConfig>[0];
