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

import { createHash } from 'node:crypto';
import { TransactionPropagation } from '@mikro-orm/core';
import { TwirpError } from 'twirpscript';
import type {
  GetOnlineRatingsPayload,
  OnlineRatingChange,
  RecordOnlineSessionPayload,
} from 'tsclients/proto/frey.pb.js';
import type {
  GamingProfile,
  ClaimGamingAchievementPayload,
  ClaimGamingAchievementResponse,
} from 'tsclients/proto/mimir.pb.js';
import {
  gamingWins,
  gamingAchievements,
  countGamingSession,
  type GamingWin,
} from '../../../Common/gaming/model.js';
import { advanceOnlineRating, ratingBounds } from '../../../Common/gaming/rating.js';
import type { ReplayGame } from '../../../Common/replay/model.js';
import { isPracticeBotId } from '../../../Common/botPool.js';
import {
  GamingPlayerEntity,
  GamingSessionEntity,
  GamingSessionPlayerEntity,
  GamingAchievementEntity,
} from '../entities/Gaming.entity.js';
import { authenticateCaller } from '../helpers/authentication.js';
import { Model } from './Model.js';
import { isGuestId } from '../../../Common/guests.js';
import { onlineSessionFingerprint, validPoolBot } from '../../../Common/gaming/bots.js';

const invalid = (msg: string): never => {
  throw new TwirpError({ code: 'invalid_argument', msg });
};

/** Common lobby only: no event entities, event jobs or event permissions participate. */
export class GamingModel extends Model {
  private async lock(key: string) {
    if (this.repo.em.getDriver().getPlatform().constructor.name !== 'SqlitePlatform')
      await this.repo.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
        'gaming:' + key,
      ]);
  }

  private async ensurePlayers(ids: number[]) {
    const existing = await this.repo.em.find(GamingPlayerEntity, { playerId: ids });
    const missing = ids.filter((id) => !existing.some((row) => row.playerId === id));
    if (!missing.length) return;
    const claimed = await this.repo.frey.ClaimGamingAccounts({ personIds: missing });
    await this.repo.em.transactional(
      async () => {
        for (const rating of claimed.ratings.sort((a, b) => a.personId - b.personId)) {
          await this.lock('player:' + rating.personId);
          if (
            await this.repo.em.findOne(
              GamingPlayerEntity,
              { playerId: rating.personId },
              { refresh: true }
            )
          )
            continue;
          const row = new GamingPlayerEntity();
          row.playerId = rating.personId;
          row.points = Math.round(rating.rating * 1000);
          row.rank = rating.rank;
          this.repo.em.persist(row);
        }
        await this.repo.em.flush();
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async ratings(payload: GetOnlineRatingsPayload) {
    const ids = [...new Set(payload.personIds)];
    if (ids.length > 250 || ids.some((id) => !Number.isSafeInteger(id) || id <= 0))
      invalid('Provide up to 250 positive person IDs');
    if (!ids.length) return { ratings: [] };
    await this.ensurePlayers(ids);
    return {
      ratings: (
        await this.repo.em.find(GamingPlayerEntity, { playerId: ids }, { refresh: true })
      ).map((row) => ({ personId: row.playerId, rating: row.points / 1000, rank: row.rank })),
    };
  }

  async profile(): Promise<GamingProfile> {
    if (!this.repo.meta.personId || !(await authenticateCaller(this.repo)))
      throw new TwirpError({ code: 'unauthenticated', msg: 'Authentication required' });
    const id = this.repo.meta.personId;
    await this.ensurePlayers([id]);
    return this.repo.em.transactional(
      async () => {
        await this.lock('player:' + id);
        return this.profileData(id);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async claimAchievement(
    payload: ClaimGamingAchievementPayload
  ): Promise<ClaimGamingAchievementResponse> {
    if (!this.repo.meta.personId || !(await authenticateCaller(this.repo)))
      throw new TwirpError({ code: 'unauthenticated', msg: 'Authentication required' });
    const id = this.repo.meta.personId;
    await this.ensurePlayers([id]);
    return this.repo.em.transactional(
      async () => {
        await this.lock('player:' + id);
        const achievement = await this.repo.em.findOne(
          GamingAchievementEntity,
          { playerId: id, achievementId: payload.achievementId },
          { refresh: true }
        );
        if (!achievement)
          throw new TwirpError({ code: 'permission_denied', msg: 'Achievement is not unlocked' });
        // Frey's idempotent receipt also recovers a successful payout whose response was lost.
        const credited = await this.repo.frey.CreditGamingAchievement({
          personId: id,
          achievementId: achievement.achievementId,
        });
        achievement.claimedAt = new Date(credited.claimedAt);
        await this.repo.em.flush();
        const profile = await this.profileData(id);
        return { profile, account: { ...credited.account, rating: profile.rating } };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  private async profileData(id: number): Promise<GamingProfile> {
    const {
      ratings: [rating],
    } = await this.ratings({ personIds: [id] });
    const player = await this.repo.em.findOneOrFail(GamingPlayerEntity, { playerId: id });
    const recent = await this.repo.em.find(
      GamingSessionPlayerEntity,
      { playerId: id },
      { orderBy: { finishedAt: 'DESC', matchId: 'DESC' }, limit: 100 }
    );
    const ranked = await this.repo.em.find(
      GamingSessionPlayerEntity,
      { playerId: id, friendly: false, practice: false },
      { orderBy: { finishedAt: 'DESC', matchId: 'DESC' }, limit: 100 }
    );
    const wins = ranked.flatMap((row) => row.wins);
    const best = [...wins].sort((a, b) => b.value - a.value || b.han - a.han || b.fu - a.fu)[0];
    const unlocked = await this.repo.em.find(GamingAchievementEntity, { playerId: id });
    const bounds = ratingBounds(rating.rank);
    const timeline = [
      ...ranked
        .slice(0, 50)
        .map((row, index) => ({ row, number: player.counters.matches - index })),
      ...recent
        .filter((row) => row.friendly || row.practice)
        .slice(0, 50)
        .map((row) => ({ row, number: 0 })),
    ].sort(
      (a, b) =>
        a.row.finishedAt.getTime() - b.row.finishedAt.getTime() ||
        a.row.matchId.localeCompare(b.row.matchId)
    );
    return {
      rating,
      rankMin: bounds.min,
      rankMax: bounds.max,
      matches: player.counters.matches,
      placements: timeline.map(({ row, number }) => ({
        matchId: row.matchId,
        number,
        place: row.place,
        score: row.score,
        finishedAt: row.finishedAt.toISOString(),
        ...(row.friendly ? { friendly: true } : {}),
        ...(row.practice ? { practice: true } : {}),
      })),
      bestHand: best ? JSON.stringify(best) : undefined,
      riichiWins: wins.filter((win) => win.style === 'riichi').length,
      openWins: wins.filter((win) => win.style === 'open').length,
      damatenWins: wins.filter((win) => win.style === 'damaten').length,
      places: player.counters.places,
      windWins: player.counters.winds,
      achievements: gamingAchievements(player.counters).map((achievement) => ({
        ...achievement,
        unlockedAt: unlocked
          .find((row) => row.achievementId === achievement.id)
          ?.unlockedAt.toISOString(),
        claimedAt: unlocked
          .find((row) => row.achievementId === achievement.id)
          ?.claimedAt?.toISOString(),
      })),
    };
  }

  async record(payload: RecordOnlineSessionPayload) {
    if (!this.repo.meta.isInternalQuery)
      throw new TwirpError({ code: 'permission_denied', msg: 'Internal query required' });
    const { players, matchId, lobbyId } = payload;
    const unranked = payload.friendly === true || payload.practice === true;
    if (
      payload.practice &&
      (payload.friendly ||
        players.filter((player) => player.personId > 0).length !== 1 ||
        players.filter((player) => isPracticeBotId(player.personId)).length !== 3)
    )
      invalid('Practice requires one registered player and three local Eidolon bots');
    if (
      lobbyId !== 0 ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(matchId) ||
      players.length !== 4 ||
      !players.some((player) => player.personId > 0) ||
      new Set(players.map((player) => player.personId)).size !== 4 ||
      players.some(
        (player) =>
          !Number.isSafeInteger(player.personId) ||
          (player.bot !== undefined
            ? !validPoolBot(player)
            : player.personId <= 0 &&
              !isGuestId(player.personId) &&
              !(unranked && isPracticeBotId(player.personId))) ||
          !Number.isSafeInteger(player.startingScore) ||
          player.startingScore <= 0 ||
          !Number.isSafeInteger(player.finalScore)
      )
    )
      invalid('Provide a completed common-lobby session with four valid participants');
    if (unranked) return this.recordUnranked(payload);
    const legacyFingerprint = onlineSessionFingerprint(payload);
    const fingerprint = createHash('sha256')
      .update(legacyFingerprint + (payload.game ?? ''))
      .digest('hex');
    const claimed = await this.repo.frey.ClaimGamingAccounts({
      personIds: players.filter((player) => player.personId > 0).map((player) => player.personId),
      matchId,
    });
    await this.ensurePlayers(
      players.filter((player) => player.personId > 0).map((player) => player.personId)
    );
    const changes = await this.repo.em.transactional(
      async () => {
        await this.lock('match:' + matchId);
        const saved = await this.repo.em.findOne(
          GamingSessionEntity,
          { matchId },
          { refresh: true }
        );
        if (saved) {
          if (saved.fingerprint !== fingerprint)
            invalid('Session ID already has a different result');
          return saved.changes;
        }
        const legacy = claimed.legacyFingerprint != null;
        if (legacy && claimed.legacyFingerprint !== legacyFingerprint)
          invalid('Session ID already has a different result');
        let game: ReplayGame | undefined;
        let wins: GamingWin[] = [];
        if (!legacy) {
          try {
            game = JSON.parse(payload.game ?? '') as ReplayGame;
          } catch {
            invalid('Completed game facts required');
          }
          if (
            !game ||
            game.version !== 1 ||
            game.id !== matchId ||
            !game.rounds?.length ||
            !game.finishedAt ||
            !Number.isFinite(Date.parse(game.finishedAt)) ||
            game.players?.length !== 4 ||
            players.some(
              (player, seat) =>
                game!.players[seat].id !== player.personId ||
                game!.scores[seat] !== player.finalScore
            ) ||
            game.rounds.some((round) => !round.result)
          )
            invalid('Completed game facts do not match the result');
          wins = gamingWins(game!);
        }
        const finishedAt = new Date(game?.finishedAt ?? Date.now());
        const result: OnlineRatingChange[] = legacy ? claimed.legacyChanges : [];
        const session = new GamingSessionEntity();
        session.matchId = matchId;
        session.fingerprint = fingerprint;
        session.finishedAt = finishedAt;
        session.changes = result;
        this.repo.em.persist(session);
        if (!legacy) {
          for (const id of players
            .filter((player) => player.personId > 0)
            .map((player) => player.personId)
            .sort((a, b) => a - b))
            await this.lock('player:' + id);
          const standings = players
            .map((player, seat) => ({ ...player, seat }))
            .sort((a, b) => b.finalScore - a.finalScore || a.seat - b.seat);
          for (const [index, played] of standings.entries()) {
            if (isGuestId(played.personId)) continue;
            if (played.bot) {
              const next = advanceOnlineRating(
                Math.round(played.bot.rating * 1000),
                played.bot.rank,
                played.finalScore - played.startingScore,
                index + 1
              );
              result.push({
                personId: played.personId,
                before: played.bot.rating,
                after: next.points / 1000,
                rankBefore: played.bot.rank,
                rankAfter: next.rank,
                place: index + 1,
              });
              continue;
            }
            const player = await this.repo.em.findOneOrFail(
              GamingPlayerEntity,
              { playerId: played.personId },
              { refresh: true }
            );
            const next = advanceOnlineRating(
              player.points,
              player.rank,
              played.finalScore - played.startingScore,
              index + 1
            );
            result.push({
              personId: player.playerId,
              before: player.points / 1000,
              after: next.points / 1000,
              rankBefore: player.rank,
              rankAfter: next.rank,
              place: index + 1,
            });
            player.points = next.points;
            player.rank = next.rank;
            const ownWins = wins.filter((win) => win.playerId === player.playerId);
            player.counters = countGamingSession(
              player.counters,
              index + 1,
              played.finalScore,
              ownWins
            );
            const history = new GamingSessionPlayerEntity();
            Object.assign(history, {
              matchId,
              playerId: player.playerId,
              place: index + 1,
              score: played.finalScore,
              finishedAt,
              wins: ownWins,
            });
            this.repo.em.persist(history);
            const earned = await this.repo.em.find(GamingAchievementEntity, {
              playerId: player.playerId,
            });
            for (const item of gamingAchievements(player.counters)) {
              if (
                item.progress < item.target ||
                earned.some((row) => row.achievementId === item.id)
              )
                continue;
              const achievement = new GamingAchievementEntity();
              achievement.playerId = player.playerId;
              achievement.achievementId = item.id;
              achievement.unlockedAt = finishedAt;
              this.repo.em.persist(achievement);
            }
          }
        }
        session.changes = result;
        await this.repo.em.flush();
        return result;
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
    // A failure here leaves the durable Njord delivery pending. Frey deduplicates coin awards.
    const coins = await this.repo.frey.RecordGamingCoins({ ...payload, game: undefined });
    return {
      changes: changes.map((change) => {
        const award = coins.changes.find((item) => item.personId === change.personId);
        return { ...change, coinsBefore: award?.coinsBefore, coinsAfter: award?.coinsAfter };
      }),
    };
  }

  private async recordUnranked(payload: RecordOnlineSessionPayload) {
    if (payload.players.some((player) => player.bot))
      invalid('Unranked matches use local Eidolon bots');
    let game: ReplayGame;
    try {
      game = JSON.parse(payload.game ?? '') as ReplayGame;
    } catch {
      return invalid('Completed game facts required');
    }
    if (
      !game ||
      game.version !== 1 ||
      game.id !== payload.matchId ||
      !game.rounds?.length ||
      !game.finishedAt ||
      !Number.isFinite(Date.parse(game.finishedAt)) ||
      game.players?.length !== 4 ||
      payload.players.some(
        (player, seat) =>
          game.players[seat].id !== player.personId || game.scores[seat] !== player.finalScore
      ) ||
      game.rounds.some((round) => !round.result)
    )
      invalid('Completed game facts do not match the result');
    const fingerprint = createHash('sha256')
      .update(
        (payload.practice ? 'practice:' : 'friendly:') +
          onlineSessionFingerprint(payload) +
          payload.game
      )
      .digest('hex');
    await this.ensurePlayers(
      payload.players.filter((player) => player.personId > 0).map((player) => player.personId)
    );
    return this.repo.em.transactional(
      async () => {
        await this.lock('match:' + payload.matchId);
        const saved = await this.repo.em.findOne(
          GamingSessionEntity,
          { matchId: payload.matchId },
          { refresh: true }
        );
        if (saved) {
          if (saved.fingerprint !== fingerprint)
            invalid('Session ID already has a different result');
          return { changes: saved.changes };
        }
        const session = new GamingSessionEntity();
        Object.assign(session, {
          matchId: payload.matchId,
          fingerprint,
          finishedAt: new Date(game.finishedAt!),
          changes: [],
        });
        this.repo.em.persist(session);
        const standings = payload.players
          .map((player, seat) => ({ ...player, seat }))
          .sort((a, b) => b.finalScore - a.finalScore || a.seat - b.seat);
        for (const [index, player] of standings.entries()) {
          if (player.personId <= 0) continue;
          const history = new GamingSessionPlayerEntity();
          Object.assign(history, {
            matchId: session.matchId,
            playerId: player.personId,
            place: index + 1,
            score: player.finalScore,
            finishedAt: session.finishedAt,
            wins: [],
            friendly: !!payload.friendly,
            practice: !!payload.practice,
          });
          this.repo.em.persist(history);
        }
        await this.repo.em.flush();
        return { changes: [] };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }
}
