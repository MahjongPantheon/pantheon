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

import { TransactionPropagation, UniqueConstraintViolationException } from '@mikro-orm/core';
import {
  GamesAddOnlineReplayPayload,
  GamesAddOnlineReplayResponse,
  TypedGamesAddOnlineReplayPayload,
} from 'tsclients/proto/mimir.pb.js';
import { Model } from './Model.js';
import { Downloader } from '../helpers/online/Downloader.js';
import { isRoninGameId, RoninDownloader } from '../helpers/online/RoninDownloader.js';
import { EventEntity } from '../entities/Event.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { PlatformType, RulesetConfig, SessionStatus } from 'tsclients/proto/atoms.pb.js';
import { OnlineParser } from '../helpers/online/Parser.js';
import { Tenhou6OnlineParser } from '../helpers/online/Tenhou6Parser.js';
import { RoundEntity } from '../entities/Round.entity.js';
import { CronModel } from './CronModel.js';
import { formatRound, makeReplayLink } from '../helpers/formatters.js';
import { SessionResultsModel } from './SessionResultsModel.js';
import { SessionState } from '../helpers/SessionState.js';
import { PlayerHistoryModel } from './PlayerHistoryModel.js';
import { PlayerHistoryEntity } from '../entities/PlayerHistory.entity.js';
import { PlayerModel } from './PlayerModel.js';
import { DataMalformedError, ExistsError, InvalidInputError } from '../helpers/errors.js';
import { sha1 } from '../helpers/crypto.js';
import { SessionPlayerEntity } from '../entities/SessionPlayer.entity.js';
import moment from 'moment-timezone';

enum ContentType {
  Xml = 1,
  Json = 2,
}

export class OnlineSessionModel extends Model {
  async addGame(data: GamesAddOnlineReplayPayload): Promise<GamesAddOnlineReplayResponse> {
    return this.repo.em
      .transactional(
        async () => {
          if (!data.link) {
            throw new Error(`Link to replay is required`);
          }
          const event = await this.repo.em.findOne(EventEntity, { id: data.eventId });
          if (!event) {
            throw new Error(`Event ${data.eventId} not found`);
          }
          if (!event.isOnline) {
            throw new Error(`Event ${data.eventId} is not online`);
          }
          if (event.finished) {
            throw new Error(`Event ${data.eventId} is already finished`);
          }

          if (event.onlinePlatform === PlatformType.PLATFORM_TYPE_RONIN) {
            return this._addRoninGame(event, data.link);
          }

          const downloader = new Downloader();
          downloader.validateUrl(data.link);
          const replayHash = downloader.getReplayHash(data.link);

          this._checkGameExpired(replayHash, event.ruleset.rules);
          await this._checkReplayHash(event.id, replayHash);

          const replay = await downloader.getReplay(data.link);
          return this.addGameContent(event, replayHash, replay.content, data.link);
        },
        { propagation: TransactionPropagation.REQUIRED }
      )
      .catch(this._handleReplayImportError);
  }

  async addTypedGame(
    data: TypedGamesAddOnlineReplayPayload
  ): Promise<GamesAddOnlineReplayResponse> {
    return this.repo.em
      .transactional(
        async () => {
          const event = await this.repo.em.findOne(EventEntity, { id: data.eventId });
          if (!event) {
            throw new Error(`Event ${data.eventId} not found`);
          }
          const isRonin =
            data.platformId === PlatformType.PLATFORM_TYPE_RONIN ||
            event.onlinePlatform === PlatformType.PLATFORM_TYPE_RONIN;
          if (isRonin) {
            this._checkRoninTypedUpload(event, data);
          } else if (event.isOnline) {
            throw new Error(`Event ${data.eventId} is not online`);
          }
          if (event.finished) {
            throw new Error(`Event ${data.eventId} is already finished`);
          }

          this._checkGameTimestampExpired(data.logTimestamp, event.ruleset.rules);
          const replayHash = isRonin ? data.replayHash.toLowerCase() : data.replayHash;
          const replayLink = isRonin ? this._roninReplayLink(replayHash) : '';
          await this._checkReplayHash(event.id, replayHash);

          return this.addGameContent(
            event,
            replayHash,
            data.content,
            replayLink,
            data.contentType,
            data.platformId
          );
        },
        { propagation: TransactionPropagation.REQUIRED }
      )
      .catch(this._handleReplayImportError);
  }

  async addGameContent(
    event: EventEntity,
    replayHash: string,
    content: string,
    replayLink: string,
    contentType: ContentType = ContentType.Xml,
    platformId: PlatformType = PlatformType.PLATFORM_TYPE_TENHOUNET
  ): Promise<GamesAddOnlineReplayResponse> {
    const withChips = event.ruleset.rules.chipsValue > 0;

    let session: SessionEntity;
    let rounds: RoundEntity[];

    if (contentType === ContentType.Xml) {
      const parser = new OnlineParser(this.repo);
      [session, , rounds] = await parser.parseToSession(event, content, withChips, platformId);
    } else {
      const parser = new Tenhou6OnlineParser(this.repo);
      [session, , rounds] = await parser.parseToSession(
        event,
        replayHash,
        content,
        withChips,
        platformId
      );
    }

    return this.storeParsedSession(event, session, rounds, replayHash, replayLink, platformId);
  }

  async storeParsedSession(
    event: EventEntity,
    session: SessionEntity,
    rounds: RoundEntity[],
    replayHash: string,
    replayLink: string,
    platformId: PlatformType,
    preserveSeating = false
  ): Promise<GamesAddOnlineReplayResponse> {
    if (rounds.length === 0) {
      throw new DataMalformedError('The replay has no rounds');
    }

    session.extraTime = 0;
    session.replayHash = replayHash;
    session.origLink = replayLink;

    const yakitori: Record<number, boolean> = {};
    for (const id of session.intermediateResults?.playerIds ?? []) {
      yakitori[id] = true;
    }

    for (const round of rounds) {
      round.session = session;
      round.hands.forEach((hand) => {
        if (hand.winnerId) {
          yakitori[hand.winnerId] = false;
        }
      });
    }

    if (event.ruleset.rules.withYakitori && session.intermediateResults) {
      session.intermediateResults.yakitori = yakitori;
    }

    const playerIds = session.intermediateResults?.playerIds ?? [];
    if (!preserveSeating)
      session.representationalHash = sha1(playerIds.join(',') + new Date().getTime().toString());
    session.endDate ??= moment.utc().format('YYYY-MM-DD HH:mm:ss');

    // History stores the session ID as a scalar, so reserve it before the final flush.
    if (!session.id) {
      const [{ id }] = await this.repo.em.execute<{ id: number }[]>(
        "select nextval('session_id_seq')::int as id"
      );
      session.id = id;
    }
    this.repo.em.persist([session, ...rounds]);

    const sessionResultsModel = this.getModel(SessionResultsModel);
    const sessionState = new SessionState(event.ruleset, playerIds, session.intermediateResults);
    const sessionResults = sessionResultsModel.getUnfinishedSessionResults(
      event.ruleset,
      event.id,
      session.id,
      sessionState,
      playerIds
    );
    session.intermediateResults = sessionState.state;
    const playerHistoryModel = this.getModel(PlayerHistoryModel);
    const lastResults = (await playerHistoryModel.findAllLastByEventAndPlayer(event.id))
      .filter((histItem) => playerIds.includes(histItem.playerId))
      .reduce(
        (acc, histItem) => {
          acc[histItem.playerId] = histItem;
          return acc;
        },
        {} as Record<number, PlayerHistoryEntity>
      );
    const playerIdsInLastResults = Object.keys(lastResults).map(Number);
    const missingPlayerResults = playerIds.filter((id) => !playerIdsInLastResults.includes(id));
    for (const id of missingPlayerResults) {
      lastResults[id] = new PlayerHistoryEntity();
      lastResults[id].avgPlace = 0;
      lastResults[id].event = event;
      lastResults[id].gamesPlayed = 0;
      lastResults[id].playerId = id;
      lastResults[id].rating = event.ruleset.rules.startRating ?? 0;
      lastResults[id].sessionId = session.id;
      this.repo.em.persist(lastResults[id]);
    }

    const playerHistoryItems = Object.values(
      playerHistoryModel.makeNewHistoryItemsForSession(
        lastResults,
        event.ruleset,
        event.id,
        session.id,
        sessionResults.reduce(
          (acc, res) => {
            acc[res.playerId] = {
              ratingDelta: res.ratingDelta,
              place: res.place,
              chips: res.chips,
            };
            return acc;
          },
          {} as Record<number, { ratingDelta: number; place: number; chips?: number }>
        )
      )
    );

    session.status = SessionStatus.SESSION_STATUS_FINISHED;

    const playerModel = this.getModel(PlayerModel);
    const cronModel = this.getModel(CronModel);

    const sessionPlayerEntities = (preserveSeating ? [] : playerIds).map((id, idx) => {
      const e = new SessionPlayerEntity();
      e.order = idx + 1;
      e.playerId = id;
      e.session = session;
      return e;
    });

    this.repo.em.persist([
      session,
      ...playerHistoryItems,
      ...sessionResults,
      ...sessionPlayerEntities,
    ]);

    const [players] = await Promise.all([
      playerModel.findById(playerIds),
      cronModel.scheduleRecalcAchievements(event.id),
      cronModel.scheduleRecalcStats(event.id, playerIds),
    ]);

    return {
      game: {
        sessionHash: session.representationalHash ?? '',
        date: session.endDate,
        replayLink: makeReplayLink(session.replayHash ?? null, platformId, session.origLink),
        players,
        finalResults: sessionResults,
        rounds: rounds.map((round) =>
          formatRound(
            round,
            new SessionState(
              event.ruleset,
              session.intermediateResults?.playerIds ?? [],
              round.lastSessionState
            ).state
          )
        ),
      },
      players,
    };
  }

  /**
   * Neither the link nor the log tells when the game was played, so the event's
   * game expiration time can't be checked here.
   */
  private async _addRoninGame(
    event: EventEntity,
    link: string
  ): Promise<GamesAddOnlineReplayResponse> {
    const { roninUrl, roninUrlInternal } = this.repo.config;
    const downloader = new RoninDownloader(roninUrl, roninUrlInternal);
    const gameId = downloader.getGameId(link);
    const replayLink = this._roninReplayLink(gameId);
    await this._checkReplayHash(event.id, gameId);
    const content = await downloader.getReplay(gameId);

    return this.addGameContent(
      event,
      gameId,
      content,
      replayLink,
      ContentType.Xml,
      PlatformType.PLATFORM_TYPE_RONIN
    );
  }

  private _roninReplayLink(gameId: string): string {
    return `${this.repo.config.roninUrl}/play/history/${gameId}`;
  }

  private _checkRoninTypedUpload(event: EventEntity, data: TypedGamesAddOnlineReplayPayload) {
    if (data.platformId !== PlatformType.PLATFORM_TYPE_RONIN) {
      throw new Error(`Event ${event.id} accepts only Ronin replays`);
    }
    if (data.contentType !== ContentType.Xml) {
      throw new Error('Ronin replays must be uploaded as XML');
    }
    if (!isRoninGameId(data.replayHash)) {
      throw new InvalidInputError('Replay hash of a Ronin game must be its game id');
    }
    if (!event.isOnline || event.onlinePlatform !== PlatformType.PLATFORM_TYPE_RONIN) {
      throw new Error(`Event ${event.id} is not an online Ronin event`);
    }
  }

  private _handleReplayImportError(error: unknown): never {
    if (
      error instanceof UniqueConstraintViolationException &&
      'constraint' in error &&
      error.constraint === 'session_replay_hash_index'
    ) {
      throw new ExistsError('This game is already added to the system');
    }
    throw error;
  }

  async _checkReplayHash(eventId: number, replayHash: string) {
    const session = await this.repo.em.findOne(SessionEntity, {
      event: this.repo.em.getReference(EventEntity, eventId),
      replayHash,
    });
    if (session) {
      throw new ExistsError('This game is already added to the system');
    }
  }

  _checkGameTimestampExpired(logTimestamp: number, rules: RulesetConfig) {
    if (!rules.gameExpirationTime) {
      return;
    }

    const currentTime = Math.floor(Date.now() / 1000);
    const expirationTimeSeconds = rules.gameExpirationTime * 60 * 60;

    if (currentTime - logTimestamp < expirationTimeSeconds) {
      return;
    }

    throw new Error(
      `Replay is older than ${rules.gameExpirationTime} hours (within JST timezone), so it can't be accepted.`
    );
  }

  _checkGameExpired(gameLink: string, rules: RulesetConfig) {
    if (!rules.gameExpirationTime) {
      return;
    }

    const regex = /(?<year>\d{4})(?<month>\d{2})(?<day>\d{2})(?<hour>\d{2})gm/is;
    const matches = regex.exec(gameLink);

    if (matches && matches.groups) {
      const { year, month, day, hour } = matches.groups;
      const date = new Date(
        parseInt(year),
        parseInt(month) - 1, // JavaScript months are 0-indexed
        parseInt(day),
        parseInt(hour),
        0,
        0
      );

      const currentTime = Math.floor(Date.now() / 1000);
      const gameTime = Math.floor(date.getTime() / 1000);
      const expirationTimeSeconds = rules.gameExpirationTime * 60 * 60;

      if (currentTime - gameTime < expirationTimeSeconds) {
        return;
      }
    }

    throw new Error(
      `Replay is older than ${rules.gameExpirationTime} hours (within JST timezone), so it can't be accepted.`
    );
  }
}
