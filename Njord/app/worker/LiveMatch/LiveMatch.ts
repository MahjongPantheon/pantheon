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

import { releaseGame, releaseGamePlayers } from '../../util/liveGames';
import { eventAssistance } from '../../../../Common/gameAssistance';
import {
  canSendSticker,
  stickerDurationMs,
  type StickerAccess,
  type PlayerSticker,
} from '../../../../Common/stickers';
import { sanitizeCosmetics } from '../../../../Common/cosmetics';
import { riichiScores } from '../riichiScores';
import { IRedisClient } from '../../util/RedisClient';
import {
  LiveMatchCommand,
  LiveMatchUpdate,
  liveGameIngress,
  liveGameEgress,
  gameData,
} from '../../util/redisSchema';
import { makeNewState, serializeState, type CurrentState } from '../CurrentState';
import { GameStateManager } from '../GameManager/GameStateManager';
import { TurnDuration } from 'tsclients/proto/atoms.pb';
import { turnDuration } from '../../../../Common/onlineRules';
import { rulesets } from '../../rulesets/Rulesets';
import { decideByActionPriority } from '../actionsPriority';
import type { BotSnapshot, BotWorker } from '../../players/BotWorker';
import type { Ruleset } from '../../rulesets/Ruleset';
import { discardableTiles, legalChiOffers } from './discardableTiles';
import { revealedHands } from './revealedHands';
import { validReaction } from './validReaction';
import { DecisionClocks, resultAnimationsMs, type TimingOptions } from './DecisionClocks';
import type { PantheonSessionPayload, PantheonSessionRound } from 'tsclients/proto/mimir.pb';
import { sessionRound } from '../../services/mimir/sessionRound';
import type { RecordOnlineSessionPayload, OnlineRatingChange } from 'tsclients/proto/frey.pb';
import { ReplayRecorder } from '../../services/replay/ReplayRecorder';
import { replayLink } from '../../services/replay/ReplayFiles';
import type { ReplayGame } from '../../../../Common/replay/model';
import type { SpectatorFeed } from '../../services/spectator/SpectatorFeed';
import type { SpectatorTable } from '../../../../Common/spectator';
import { tournamentGraceMs } from '../../../../Common/pantheonTournament';
import { BotStickers, type BotSticker } from './BotStickers';
import { isGuestId } from '../../../../Common/guests';
import { isPoolBotId, isPracticeBotId, publicPoolBot } from '../../../../Common/botPool';
import { poolBotLease, poolLeaseSeconds } from '../../players/botPool';

export type LiveMatchInfo = import('../../util/redisSchema').LiveMatchInfo;
export type LiveMatchOptions = {
  onChallengeHeartbeat?: (
    lease: import('../../services/frey/CharacterChallenges').ChallengeLease
  ) => Promise<unknown>;
  onChallengeCompleted?: (
    payload: import('tsclients/proto/frey.pb').FinishOnlineCharacterChallengePayload
  ) => Promise<NonNullable<SessionResult['characterChallenge']>>;
  loadStickerProfiles?: (
    ids: number[]
  ) => Promise<Array<{ id: number; characterId?: string; bondUnlocked?: boolean }>>;
  bots?: BotWorker[];
  botStickerRandom?: () => number;
  ruleset?: Ruleset;
  seed?: string;
  state?: CurrentState;
  timing?: Partial<TimingOptions>;
  onCompleted?: (data: PantheonSessionPayload) => Promise<void>;
  onReplayCompleted?: (game: ReplayGame) => Promise<void>;
  onRankedCompleted?: (data: RecordOnlineSessionPayload) => Promise<OnlineRatingChange[]>;
  onDisconnected?: (playerId: number) => Promise<void>;
};

type Request = EgressActionRequiringResponse & { requestId: number; discardWaits?: DiscardWaits };

const unavailable = (action: Request) => {
  if (action.type === 'egress_ankanDeclared' || action.type === 'egress_shominkanDeclared')
    return !action.status.canRon || action.status.isFuriten;
  if (action.type !== 'egress_tileDiscarded') return false;
  const { canRon, isFuriten, canKan, canPon, canChi } = action.status;
  const offered = (value: boolean | number[][]) =>
    Array.isArray(value) ? value.length > 0 : value;
  return !(canRon && !isFuriten) && !canKan && !offered(canPon) && !offered(canChi);
};

const needsResponse = (
  player: number,
  action: EgressAction
): action is EgressActionRequiringResponse =>
  action.type === 'egress_endOfRoundConfirmation' ||
  action.type === 'egress_ankanDeclared' ||
  action.type === 'egress_shominkanDeclared' ||
  (action.type === 'egress_tileTaken' && action.player === player) ||
  (action.type === 'meldDeclared' &&
    action.player === player &&
    (action.meld.type === 'chi' || action.meld.type === 'pon')) ||
  (action.type === 'egress_tileDiscarded' && action.player !== player);

/** One serial engine owner; every connection receives only its player projection. */
export class LiveMatch {
  readonly bots: BotWorker[];
  readonly engine: GameStateManager;
  private readonly connections = new Map<string, number>();
  private readonly pending = new Map<number, Request>();
  private readonly window = new Map<number, Request>();
  private readonly reactions: PlayerIngressReaction[] = [];
  private readonly announcedRons = new Set<number>();
  private readonly outbox: Array<{ player: number; action: EgressAction }> = [];
  private serial = Promise.resolve();
  private sequence = 0;
  private started = false;
  private readonly readyPlayers = new Set<number>();
  private ended = false;
  private finished = false;
  private closing = false;
  private cleanupDone = false;
  private endPublished = false;
  private finalizing?: Promise<void>;
  private firstHandFinished = false;
  private pausedAt?: number;
  private challengeHeartbeat?: ReturnType<typeof setInterval>;
  private challengeResult?: SessionResult['characterChallenge'];
  private challengeSubmission?: import('tsclients/proto/frey.pb').FinishOnlineCharacterChallengePayload;
  private timer?: ReturnType<typeof setTimeout>;
  private decisionTimer?: ReturnType<typeof setTimeout>;
  private readonly botTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly botStickers: BotStickers;
  private readonly botStickerOutbox: BotSticker[] = [];
  private readonly clocks: DecisionClocks;
  private readonly latency = new Map<number, number>();
  private readonly cosmetics: Record<number, PlayerCosmetics> = {};
  private readonly disconnectedTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly automaticPlayers = new Set<number>();
  private readonly onDisconnected?: LiveMatchOptions['onDisconnected'];
  private stop?: () => Promise<void>;
  private readonly startedAt = new Date().toISOString();
  private readonly history: unknown[] = [];
  private readonly completedRounds: PantheonSessionRound[] = [];
  private archived = false;
  private readonly onCompleted?: LiveMatchOptions['onCompleted'];
  private readonly onRankedCompleted?: LiveMatchOptions['onRankedCompleted'];
  private rankedPayload?: RecordOnlineSessionPayload;
  private ratingSubmission?: Promise<OnlineRatingChange[] | undefined>;
  private readonly startingScores: Record<number, number>;
  private ratingChanges?: OnlineRatingChange[];
  private rankingRetry?: ReturnType<typeof setTimeout>;
  private readonly recorder?: ReplayRecorder;
  private replaySaved = false;
  private readonly onReplayCompleted?: LiveMatchOptions['onReplayCompleted'];
  private spectator?: SpectatorFeed;
  private spectatorFinished = false;
  private spectatorCue?: SpectatorTable['frame']['acting'];
  private spectatorLastDiscard?: SpectatorTable['frame']['lastDiscard'];
  private spectatorDrawn?: { player: number; tile: number };
  private spectatorTsumogiri: number[] = [];
  setSpectatorFeed(feed: SpectatorFeed) {
    this.spectator = feed;
  }

  constructor(
    private readonly client: IRedisClient,
    readonly gameId: string,
    readonly info: LiveMatchInfo,
    private readonly options: LiveMatchOptions = {}
  ) {
    this.bots = options.bots ?? [];
    this.botStickers = new BotStickers(
      this.bots
        .filter(
          (bot) =>
            !info.poolBots?.some(
              (profile) => profile.id === bot.playerId && profile.characterId !== 'charbot'
            )
        )
        .map((bot) => bot.playerId),
      options.botStickerRandom
    );
    this.onDisconnected = options.onDisconnected;
    // Recruitment challenges settle directly with Frey and never publish a replay.
    if (!info.characterChallenge) {
      this.recorder = new ReplayRecorder(info.players, info.poolBots?.map(publicPoolBot));
      this.onReplayCompleted = options.onReplayCompleted;
    }
    this.onCompleted = info.lobbyId > 0 ? options.onCompleted : undefined;
    const practice =
      info.human !== undefined &&
      info.human > 0 &&
      !info.friendly &&
      info.players.filter((id) => id > 0).length === 1 &&
      info.players.includes(info.human) &&
      info.players.filter(isPracticeBotId).length === 3 &&
      this.bots.length === 3 &&
      new Set(this.bots.map((bot) => bot.playerId)).size === 3 &&
      this.bots.every(
        (bot) => isPracticeBotId(bot.playerId) && info.players.includes(bot.playerId)
      );
    this.onRankedCompleted =
      info.lobbyId === 0 &&
      info.players.length === 4 &&
      info.players.every(
        (id) =>
          id > 0 ||
          isGuestId(id) ||
          ((info.friendly === true || practice) && isPracticeBotId(id)) ||
          (isPoolBotId(id) && info.poolBots?.some((bot) => bot.id === id))
      ) &&
      info.players.some((id) => id > 0) &&
      (!this.bots.length ||
        ((info.friendly === true || practice) &&
          this.bots.every(
            (bot) =>
              isPracticeBotId(bot.playerId) && (practice || info.botPlayers?.includes(bot.playerId))
          )) ||
        (info.poolBots?.length === this.bots.length &&
          this.bots.every((bot) =>
            info.poolBots?.some((profile) => profile.id === bot.playerId)
          ))) &&
      (!info.human || practice) &&
      !info.characterChallenge
        ? options.onRankedCompleted
        : undefined;
    const state =
      options.state ??
      makeNewState(
        info.players,
        info.characterChallenge
          ? { ...rulesets.get('Tenhou')!, tonpuusen: true }
          : (options.ruleset ?? rulesets.get('Tenhou')!)
      );
    this.clocks = new DecisionClocks({
      ...turnDuration(state.ruleset.turnDuration ?? TurnDuration.TURN_DURATION_UNSPECIFIED),
      ...options.timing,
    });
    this.clocks.reset(info.players);
    this.engine = new GameStateManager(
      gameId,
      state,
      (player, _id, action) => {
        if (action.type === 'egress_endOfRoundConfirmation') this.firstHandFinished = true;
        this.outbox.push({ player, action });
      },
      {
        wallSeed: options.seed,
        onAction: (action, recordedState) => {
          const seat = (id: number) => this.info.players.indexOf(id);
          if (action.type === 'handsReady') {
            this.spectatorLastDiscard = undefined;
            this.spectatorTsumogiri = [];
            const player = recordedState.players[recordedState.currentRound % 4];
            this.spectatorDrawn = { player, tile: action.hands[player].at(-1)! };
          }
          if (action.type === 'tileTaken' || action.type === 'replacementTileTaken')
            this.spectatorDrawn = {
              player: action.player,
              tile: action.type === 'tileTaken' ? action.tile : action.replacementTile,
            };
          if (action.type === 'tileDiscarded') {
            if (
              this.spectatorDrawn?.player === action.player &&
              this.spectatorDrawn.tile === action.tile
            )
              this.spectatorTsumogiri.push(action.tile);
            this.spectatorDrawn = undefined;
            this.spectatorLastDiscard = { seat: seat(action.player), tile: action.tile };
          }
          if (action.type === 'meldDeclared') this.spectatorDrawn = undefined;
          if (action.type === 'meldDeclared')
            this.spectatorCue = {
              seats: [seat(action.player)],
              action:
                action.meld.type === 'chi' ? 'chi' : action.meld.type === 'pon' ? 'pon' : 'kan',
            };
          if (action.type === 'tileDiscarded' && action.riichi)
            this.spectatorCue = { seats: [seat(action.player)], action: 'riichi' };
          if (action.type === 'ronDeclared')
            this.spectatorCue = {
              seats: action.outcome.wins.map((win) => seat(win.winnerId)),
              action: 'ron',
            };
          if (action.type === 'tsumoDeclared')
            this.spectatorCue = { seats: [seat(action.outcome.winnerId)], action: 'tsumo' };
          if (action.type === 'drawDeclared' || action.type === 'abortDeclared')
            this.spectatorCue = { seats: [], action: 'draw' };
          this.recorder?.action(
            action,
            recordedState,
            this.engine.roundState?.getIndicatorTiles() ?? []
          );
          this.botStickerOutbox.push(...this.botStickers.onAction(action, recordedState));
        },
      }
    );
    this.startingScores = { ...this.engine.state.scores };
    this.engine.onGameEnded(() => {
      this.finished = true;
    });
  }

  private stickerAccess: Record<number, StickerAccess> = {};
  private lastSticker?: PlayerSticker;
  private stickerSequence = 0;
  private readonly automation = new Map<number, MatchAutomation>();
  private matchAutomation(player: number): MatchAutomation {
    return (
      this.automation.get(player) ?? {
        sortHand: true,
        win: false,
        passMelds: false,
        drawDiscard: false,
        keepWin: false,
      }
    );
  }
  private readonly stickerSentAt = new Map<number, number>();

  async connect() {
    const profiles =
      (await this.options.loadStickerProfiles?.(this.humans.filter((id) => id > 0))) ?? [];
    for (const player of this.humans) {
      const profile = profiles.find((entry) => entry.id === player);
      this.stickerAccess[player] = {
        characterId: (profile?.characterId ?? 'female1').replace(/_bond$/, ''),
        bondUnlocked: profile?.bondUnlocked === true,
      };
    }
    if (this.info.characterChallenge)
      this.stickerAccess[this.info.characterChallenge.targetPlayer] = {
        characterId: this.info.characterChallenge.characterId,
        bondUnlocked: false,
      };
    await this.spectator?.open();
    this.bots.forEach((bot) => bot.connect());
    this.stop = await this.client.subscribe<LiveMatchCommand>(
      liveGameIngress(this.gameId),
      (command) => {
        void this.receive(command).catch(async (error: unknown) => {
          console.error('Live match failed', this.gameId, error);
          await this.close();
        });
      }
    );
    if (this.info.characterChallenge && this.options.onChallengeHeartbeat) {
      await this.touchChallenge();
      this.challengeHeartbeat = setInterval(() => {
        const next = this.serial.then(() => this.touchChallenge());
        this.serial = next.catch(console.error);
      }, 30_000);
      this.challengeHeartbeat.unref?.();
    }
    if (this.info.tournament) {
      this.started = true;
      for (const player of this.humans) this.watchDisconnection(player);
      this.engine.nextRound();
      await this.flush();
    } else this.startLeaveTimer();
  }

  receive(command: LiveMatchCommand) {
    // The socket adapter timestamps before Redis publication; local callers use arrival time.
    const receivedAt =
      command.type === 'reaction' && Number.isFinite(command.receivedAt)
        ? Math.min(command.receivedAt!, Date.now())
        : Date.now();
    const next = this.serial.then(async () => {
      if (
        this.ended ||
        this.closing ||
        this.challengeSubmission ||
        !this.humans.includes(command.player)
      )
        return;
      if (command.type === 'leaveChallenge') {
        if (this.info.characterChallenge && [...this.connections.values()].includes(command.player))
          await this.close();
        return;
      }
      if (command.type === 'leaveAi') {
        if (
          (this.info.human === command.player || this.canCancelMatch(command.player)) &&
          !this.info.characterChallenge &&
          !this.info.tournament &&
          [...this.connections.values()].includes(command.player)
        )
          await this.close();
        return;
      }
      if (command.type === 'automation') {
        if (
          ![...this.connections.values()].includes(command.player) ||
          this.finished ||
          !['sortHand', 'win', 'passMelds', 'drawDiscard', 'keepWin'].includes(command.key) ||
          typeof command.enabled !== 'boolean'
        )
          return;
        const automation = {
          ...this.matchAutomation(command.player),
          [command.key]: command.enabled,
        };
        this.automation.set(command.player, automation);
        await this.publish({ type: 'automation', player: command.player, automation });
        const request = this.pending.get(command.player);
        if (request && this.autoPass(command.player, request)) {
          await this.accept(command.player, { type: 'pass', player: command.player });
          await this.flush();
        }
        return;
      }
      if (command.type === 'sticker') {
        if (
          !this.started ||
          this.finished ||
          ![...this.connections.values()].includes(command.player) ||
          !canSendSticker(command.stickerId, this.stickerAccess[command.player]) ||
          Date.now() - (this.stickerSentAt.get(command.player) ?? -Infinity) < stickerDurationMs
        )
          return;
        this.stickerSentAt.set(command.player, Date.now());
        await this.sendSticker(command.player, command.stickerId);
        return;
      }
      if (command.type === 'cosmetics') {
        if (![...this.connections.values()].includes(command.player)) return;
        this.cosmetics[command.player] = sanitizeCosmetics(command.cosmetics);
        await this.publish({ type: 'cosmetics', cosmetics: { ...this.cosmetics } });
        if (this.started && this.spectator && !this.spectatorFinished)
          await this.spectator.append(this.spectatorTable());
        return;
      }
      if (command.type === 'latency') {
        if (Number.isFinite(command.rttMs) && command.rttMs >= 0 && command.rttMs <= 10_000)
          this.latency.set(command.player, command.rttMs);
        return;
      }
      if (command.type === 'presented') {
        if (this.pausedAt !== undefined) return;
        if (
          ![...this.connections.values()].includes(command.player) ||
          !Number.isFinite(command.receivedAt)
        )
          return;
        if (
          this.clocks.present(
            command.player,
            command.requestId,
            Math.min(command.receivedAt, Date.now())
          )
        ) {
          await this.snapshot(command.player);
          this.armTimers();
        }
        return;
      }
      if (command.type === 'disconnected') {
        const removed = this.connections.delete(command.connectionId);
        if (
          removed &&
          this.info.tournament &&
          ![...this.connections.values()].includes(command.player)
        )
          this.watchDisconnection(command.player);
        if (
          removed &&
          (this.info.characterChallenge || this.info.friendly === true) &&
          !this.connections.size
        ) {
          this.pausedAt ??= Date.now();
          clearTimeout(this.decisionTimer);
          for (const timer of this.botTimers.values()) clearTimeout(timer);
          this.botTimers.clear();
          this.startLeaveTimer();
          await this.touchChallenge();
        } else if (
          removed &&
          this.started &&
          this.info.human !== undefined &&
          !this.connections.size
        )
          this.startLeaveTimer();
        return;
      }
      if (command.type === 'connected' || command.type === 'ready') {
        if (!this.automation.has(command.player))
          this.automation.set(command.player, {
            ...this.matchAutomation(command.player),
            drawDiscard: command.initialDrawDiscard === true,
            keepWin: command.initialKeepWin === true,
          });
        clearTimeout(this.disconnectedTimers.get(command.player));
        this.disconnectedTimers.delete(command.player);
        if (command.type === 'ready') this.readyPlayers.add(command.player);
        this.connections.set(command.connectionId, command.player);
        if (this.info.friendly) this.cancelLeaveTimer();
        if (this.pausedAt !== undefined) {
          this.clocks.shift(Date.now() - this.pausedAt);
          this.pausedAt = undefined;
          this.cancelLeaveTimer();
          for (const [player, request] of this.pending) {
            const bot = this.bots.find((item) => item.playerId === player);
            const reaction = bot?.react(request, this.botSnapshot(player, request));
            if (reaction) this.scheduleBotReaction(request, reaction, Date.now());
          }
          this.armTimers();
        }
        await this.touchChallenge();
        if (command.cosmetics) {
          this.cosmetics[command.player] = sanitizeCosmetics(command.cosmetics);
          await this.publish({ type: 'cosmetics', cosmetics: { ...this.cosmetics } });
        }
        if (this.started) {
          this.cancelLeaveTimer();
          await this.snapshot(command.player, command.syncId);
          const request = this.pending.get(command.player);
          if (request)
            await this.publish({ type: 'action', player: command.player, action: request });
        } else if (
          this.humans.every(
            (id) => this.readyPlayers.has(id) && [...this.connections.values()].includes(id)
          )
        ) {
          this.cancelLeaveTimer();
          this.started = true;
          this.engine.nextRound();
          await this.flush();
          if (command.syncId !== undefined) {
            await this.snapshot(command.player, command.syncId);
            const request = this.pending.get(command.player);
            if (request)
              await this.publish({ type: 'action', player: command.player, action: request });
          }
        } else {
          await this.snapshot(
            command.syncId === undefined ? undefined : command.player,
            command.syncId
          );
        }
        return;
      }
      if (
        command.type !== 'reaction' ||
        this.pausedAt !== undefined ||
        this.automaticPlayers.has(command.player) ||
        ![...this.connections.values()].includes(command.player)
      )
        return;
      const request = this.pending.get(command.player);
      if (!request || request.requestId !== command.requestId) return;
      const deadline = this.clocks.deadline(command.player);
      if (deadline !== undefined && receivedAt > deadline) return;
      if (command.reaction.player !== command.player) return;
      if (!this.validReaction(request, command.reaction)) return;
      await this.accept(command.player, command.reaction, receivedAt);
      await this.flush();
    });
    this.serial = next.catch(() => {});
    return next;
  }

  private canCancelMatch(player: number) {
    return (
      player > 0 &&
      this.info.lobbyId === 0 &&
      !this.info.human &&
      !this.info.tournament &&
      !this.info.characterChallenge &&
      !this.firstHandFinished &&
      !this.finished &&
      this.engine.state.currentRound === 0 &&
      this.engine.state.honbaCount === 0 &&
      this.info.players.length === 4 &&
      this.bots.length === 3 &&
      this.humans.length === 1 &&
      this.humans[0] === player
    );
  }

  private get humans() {
    return this.info.players.filter((id) => !this.bots.some((bot) => bot.playerId === id));
  }

  private autoPass(player: number, request: Request) {
    return (
      this.matchAutomation(player).passMelds &&
      ['egress_tileDiscarded', 'egress_ankanDeclared', 'egress_shominkanDeclared'].includes(
        request.type
      ) &&
      'status' in request &&
      'canRon' in request.status &&
      !request.status.canRon
    );
  }

  private validReaction(request: Request, reaction: PlayerIngressReaction) {
    return validReaction(this.engine.state, request, reaction);
  }

  private finishRequest(player: number, receivedAt: number) {
    const request = this.pending.get(player)!;
    clearTimeout(this.botTimers.get(request.requestId));
    this.botTimers.delete(request.requestId);
    this.clocks.finish(player, receivedAt);
    this.pending.delete(player);
    return request;
  }

  private async accept(player: number, reaction: PlayerIngressReaction, receivedAt = Date.now()) {
    const request = this.finishRequest(player, receivedAt);
    if (
      (request.type === 'egress_tileDiscarded' ||
        request.type === 'egress_ankanDeclared' ||
        request.type === 'egress_shominkanDeclared') &&
      request.status.canRon &&
      !request.status.isFuriten &&
      reaction.type !== 'declareRon'
    )
      this.engine.roundState?.passRon(player);
    if (this.onCompleted) this.history.push({ at: Date.now(), player, reaction });
    this.reactions.push(reaction);
    if (reaction.type === 'declareRon' && !this.engine.state.ruleset.atamahane) {
      this.announcedRons.add(player);
      for (const recipient of this.humans)
        this.outbox.push({
          player: recipient,
          action: { type: 'egress_ronDeclared', player: [player] },
        });
    }
    const priority =
      reaction.type === 'declareRon'
        ? 3
        : reaction.type === 'declareMeld' && ['pon', 'daiminkan'].includes(reaction.meld.type)
          ? 2
          : 0;
    if (priority) {
      for (const [other, pending] of this.pending) {
        const canRon =
          (pending.type === 'egress_tileDiscarded' ||
            pending.type === 'egress_ankanDeclared' ||
            pending.type === 'egress_shominkanDeclared') &&
          pending.status.canRon &&
          !pending.status.isFuriten;
        const canMeld =
          priority === 2 &&
          pending.type === 'egress_tileDiscarded' &&
          (pending.status.canKan ||
            (Array.isArray(pending.status.canPon) && pending.status.canPon.length > 0));
        if (!canRon && !canMeld) this.finishRequest(other, receivedAt);
        else if (pending.type === 'egress_tileDiscarded') {
          // Keep only choices which can still match or override the accepted call.
          const remaining = {
            ...pending,
            status: {
              ...pending.status,
              canChi: false as const,
              ...(priority === 3 ? { canPon: false as const, canKan: false } : {}),
            },
          };
          this.pending.set(other, remaining);
          this.window.set(other, remaining);
          if (
            priority === 2 &&
            Array.isArray(pending.status.canChi) &&
            pending.status.canChi.length &&
            this.humans.includes(other)
          )
            await this.publish({ type: 'action', player: other, action: remaining });
        }
      }
    }
    if (this.pending.size !== 0) return;
    const requests = new Map(this.window);
    const reactions = this.reactions.splice(0);
    this.window.clear();
    switch (request.type) {
      case 'egress_tileTaken':
        this.engine.onTileTakenReactionReceived(
          request.status,
          reaction.type === 'declareRon' ? { type: 'declareRon', players: [player] } : reaction
        );
        break;
      case 'meldDeclared':
        this.engine.onMeldDeclaredReactionReceived(
          reaction.type === 'declareRon' ? { type: 'declareRon', players: [player] } : reaction
        );
        break;
      case 'egress_tileDiscarded': {
        const statuses = this.engine.players.map((id) => {
          const value = requests.get(id);
          return value?.type === 'egress_tileDiscarded' ? value.status : undefined;
        });
        this.engine.onTileDiscardedReactionReceived(
          {
            discardedTile: request.status.discardedTile,
            isRiichi: request.status.isRiichi,
            canRon: statuses.map((s) => s?.canRon ?? false),
            canKan: statuses.map((s) => s?.canKan ?? false),
            canPon: statuses.map((s) => s?.canPon ?? false),
            canChi: statuses.map((s) => s?.canChi ?? false),
            isFuriten: statuses.map((s) => s?.isFuriten ?? false),
          },
          decideByActionPriority(reactions)
        );
        break;
      }
      case 'egress_endOfRoundConfirmation':
        this.engine.onEndRoundConfirm();
        break;
      case 'egress_ankanDeclared':
      case 'egress_shominkanDeclared': {
        const status: ShominkanOrAnkanDeclaredStatus = {
          ...request.status,
          canRon: this.engine.players.map((id) => {
            const value = requests.get(id);
            return value?.type === request.type && value.status.canRon;
          }),
          isFuriten: this.engine.players.map(() => false),
        };
        const result = decideByActionPriority(reactions);
        if (request.type === 'egress_ankanDeclared')
          this.engine.onAnkanDeclaredReactionReceived(status, result);
        else this.engine.onShominkanDeclaredReactionReceived(status, result);
        break;
      }
    }
  }

  private async flush() {
    if (this.pausedAt !== undefined) return;
    while (this.outbox.length !== 0 && !this.ended) {
      const batch = this.outbox.splice(0);
      const completed = batch.find(
        ({ action }) => action.type === 'egress_endOfRoundConfirmation'
      )?.action;
      if (completed?.type === 'egress_endOfRoundConfirmation') {
        this.recorder?.result({
          ...completed,
          revealedHands: revealedHands(completed.status, this.engine.state.roundState, (id) =>
            this.engine.state.ruleset.disableWaitPopups
              ? []
              : (this.engine.roundState?.getHandWaits(id) ?? [])
          ),
        });
      }
      if (this.onCompleted) {
        this.history.push(
          JSON.parse(
            JSON.stringify({
              at: Date.now(),
              actions: batch,
              ...(batch.some(({ action }) => action.type === 'egress_handReady')
                ? { state: this.engine.state }
                : {}),
            })
          )
        );
        const result = batch.find(
          ({ action }) => action.type === 'egress_endOfRoundConfirmation'
        )?.action;
        if (result?.type === 'egress_endOfRoundConfirmation')
          this.completedRounds.push(sessionRound(result, this.engine.state));
      }
      // Record reactions before final replay persistence, while delivering them
      // only after the deal/Ron actions below reach the players.
      const botStickers = this.botStickerOutbox
        .splice(0)
        .filter((sticker) => sticker.player !== this.info.characterChallenge?.targetPlayer)
        .map((sticker) => this.recordSticker(sticker.player, sticker.stickerId));
      if (completed?.type === 'egress_endOfRoundConfirmation' && completed.sessionEnded)
        await this.archiveCompleted();
      if (batch.some(({ action }) => action.type === 'egress_handReady')) {
        for (const player of this.humans) {
          const previous = this.matchAutomation(player);
          const automation = {
            sortHand: true,
            win: previous.keepWin === true && previous.win,
            passMelds: false,
            drawDiscard: previous.drawDiscard,
            keepWin: previous.keepWin === true,
          };
          this.automation.set(player, automation);
          await this.publish({ type: 'automation', player, automation });
        }
        this.clocks.reset(this.info.players);
        this.announcedRons.clear();
      }
      const immediateResponses: Array<{ player: number; reaction: PlayerIngressReaction }> = [];
      for (const { player, action: rawAction } of batch) {
        const engineAction = legalChiOffers(this.engine.state, player, rawAction);
        const action =
          engineAction.type === 'egress_tileTaken'
            ? {
                ...engineAction,
                status: {
                  ...engineAction.status,
                  isFuriten:
                    this.engine.roundState?.checkFuriten(player, engineAction.status.takenTile) ??
                    false,
                },
              }
            : engineAction.type === 'egress_endOfRoundConfirmation'
              ? {
                  ...engineAction,
                  revealedHands: revealedHands(
                    engineAction.status,
                    this.engine.state.roundState,
                    (id) =>
                      this.engine.state.ruleset.disableWaitPopups
                        ? []
                        : (this.engine.roundState?.getHandWaits(id) ?? [])
                  ),
                }
              : engineAction;
        const requestedAt = Date.now();
        let output: EgressAction & { requestId?: number } = action;
        if (needsResponse(player, action)) {
          const legal = discardableTiles(this.engine.state, player, action);
          const request = {
            ...action,
            requestId: ++this.sequence,
            discardableTiles: legal,
            discardWaits:
              legal && this.humans.includes(player) && !this.engine.state.ruleset.disableWaitPopups
                ? this.engine.roundState?.getDiscardWaits(player, legal)
                : undefined,
          };
          this.pending.set(player, request);
          this.window.set(player, request);
          if (this.humans.includes(player) && !this.automaticPlayers.has(player)) {
            if (unavailable(request) || this.autoPass(player, request))
              immediateResponses.push({ player, reaction: { type: 'pass', player } });
            else
              this.clocks.start(
                player,
                request.requestId,
                request.type === 'egress_endOfRoundConfirmation',
                this.latency.get(player),
                request.type === 'egress_endOfRoundConfirmation'
                  ? 1 +
                      (request.status.type === 'ron'
                        ? request.status.wins.length
                        : request.status.type === 'tsumo'
                          ? 1
                          : 0)
                  : 1,
                request.type === 'egress_endOfRoundConfirmation'
                  ? resultAnimationsMs(request.status)
                  : 0
              );
          }
          output = request;
        }
        const bot = this.bots.find((item) => item.playerId === player);
        if (bot) {
          const reaction = bot.react(output, this.botSnapshot(player, output));
          const request = this.pending.get(player);
          if (reaction && request) {
            if (reaction.player !== player || !this.validReaction(request, reaction))
              throw new Error('Bot returned a reaction outside its response window');
            if (unavailable(request)) immediateResponses.push({ player, reaction });
            else this.scheduleBotReaction(request, reaction, requestedAt);
          }
        } else if (this.humans.includes(player)) {
          if (this.automaticPlayers.has(player)) {
            const request = this.pending.get(player);
            if (request)
              this.scheduleBotReaction(request, this.timeoutReaction(player, request), requestedAt);
          }
          if (action.type === 'egress_endOfRoundConfirmation') {
            const result = action.status;
            const declaration: EgressAction =
              result.type === 'ron'
                ? { type: 'egress_ronDeclared', player: result.wins.map((win) => win.winnerId) }
                : result.type === 'tsumo'
                  ? { type: 'egress_tsumoDeclared', player: result.winnerId }
                  : result.type === 'draw'
                    ? { type: 'egress_drawDeclared' }
                    : { type: 'egress_abortDeclared', player: result.player };
            if (
              declaration.type !== 'egress_ronDeclared' ||
              declaration.player.some((winner) => !this.announcedRons.has(winner))
            )
              await this.publish({ type: 'action', player, action: declaration });
          }
          await this.publish({ type: 'action', player, action: output });
        }
      }
      if (botStickers.length) {
        // Establish the new deal/result frame before attaching its stickers to
        // the delayed feed, including the first deal where no frame exists yet.
        if (this.spectator && !this.spectatorFinished) {
          await this.spectator.append(this.spectatorTable());
          this.spectatorCue = undefined;
        }
        for (const sticker of botStickers) await this.publishSticker(sticker);
      }
      for (const { player, reaction } of immediateResponses) await this.accept(player, reaction);
    }
    if (this.finished) {
      await this.close();
      return;
    }
    await this.client.set(gameData(this.gameId), serializeState(this.engine.state));
    if (this.started && this.spectator && !this.spectatorFinished) {
      await this.spectator.append(this.spectatorTable());
      this.spectatorCue = undefined;
    }
    await this.snapshot();
    this.armTimers();
  }

  private async snapshot(onlyPlayer?: number, syncId?: string) {
    for (const bot of this.info.poolBots ?? [])
      if ((await this.client.get(poolBotLease(bot.id), '')) === this.gameId)
        await this.client.expire(poolBotLease(bot.id), poolLeaseSeconds);
    const state = this.engine.state;
    const round = state.roundState;
    for (const player of onlyPlayer === undefined ? this.humans : [onlyPlayer]) {
      const request = this.window.get(player);
      const draw = [...this.window.values()].find((action) => action.type === 'egress_tileTaken');
      await this.publish({
        type: 'snapshot',
        player,
        snapshot: {
          ...(syncId === undefined ? {} : { syncId }),
          matchId: this.gameId,
          ...(this.info.poolBots ? { poolBots: this.info.poolBots.map(publicPoolBot) } : {}),
          automation: this.matchAutomation(player),
          canCancelMatch: this.canCancelMatch(player),
          stickerAccess: this.stickerAccess[player],
          cosmetics: { ...this.cosmetics },
          botPlayers: this.info.botPlayers ?? this.bots.map((bot) => bot.playerId),
          players: state.players,
          ...(this.automaticPlayers.has(player) ? { automaticPlay: true } : {}),
          hand: round.hands[player] ?? [],
          handsLengths: Object.fromEntries(
            state.players.map((id) => [id, round.hands[id]?.length ?? 0])
          ),
          discards: round.discards,
          melds: round.melds,
          riichi: round.riichi,
          scores:
            request?.type === 'egress_endOfRoundConfirmation'
              ? state.scores
              : riichiScores(state.scores, Object.keys(round.riichi).map(Number)),
          currentRound: state.currentRound,
          lastRound: state.ruleset.tonpuusen ? 3 : 7,
          honbaCount: state.honbaCount,
          riichiCount: state.riichiCount,
          currentPlayer: this.engine.roundState?.getCurrentPlayer() ?? state.players[0],
          currentMoveIdx: round.currentMoveIdx,
          indicators: this.engine.roundState?.getIndicatorTiles() ?? [],
          ...eventAssistance(state.ruleset),
          redDora: state.ruleset.akadora,
          discardableTiles: request ? discardableTiles(state, player, request) : undefined,
          discardWaits: this.pending.get(player)?.discardWaits,
          tilesRemaining: round.wall.length,
          isFuriten:
            this.engine.roundState?.checkFuriten(
              player,
              draw?.type === 'egress_tileTaken' && draw.player === player
                ? draw.status.takenTile
                : undefined
            ) ?? false,
          timing: this.clocks.snapshot(),
          greeting: this.started
            ? undefined
            : {
                readyPlayers: this.info.players.filter(
                  (id) => !this.humans.includes(id) || this.readyPlayers.has(id)
                ),
              },
          drawnTile:
            draw?.type === 'egress_tileTaken'
              ? { player: draw.player, tile: draw.player === player ? draw.status.takenTile : -1 }
              : undefined,
          roundResult:
            request?.type === 'egress_endOfRoundConfirmation'
              ? { action: request, confirmed: !this.pending.has(player) }
              : undefined,
        },
      });
    }
  }

  private spectatorTable(): SpectatorTable {
    const state = this.engine.state;
    const round = state.roundState;
    const result = [...this.window.values()].find(
      (request) => request.type === 'egress_endOfRoundConfirmation'
    );
    const draw = [...this.window.values()].find((request) => request.type === 'egress_tileTaken');
    const roundResult =
      result?.type === 'egress_endOfRoundConfirmation'
        ? {
            type: result.type,
            status: result.status,
            settlement: result.settlement,
            indicators: result.indicators,
            sessionEnded: result.sessionEnded,
            revealedHands: structuredClone(
              result.revealedHands ??
                revealedHands(result.status, round, (id) =>
                  this.engine.state.ruleset.disableWaitPopups
                    ? []
                    : (this.engine.roundState?.getHandWaits(id) ?? [])
                )
            ),
          }
        : undefined;
    return {
      round: state.currentRound,
      sticker: this.lastSticker,
      cosmetics: { ...this.cosmetics },
      botPlayers: this.info.botPlayers ?? this.bots.map((bot) => bot.playerId),
      honba: state.honbaCount,
      ...eventAssistance(state.ruleset),
      redDora: state.ruleset.akadora,
      tonpuusen: state.ruleset.tonpuusen,
      roundResult,
      frame: {
        hands: state.players.map((id) => [...(round.hands[id] ?? [])]),
        discards: state.players.map((id) => [...(round.discards[id] ?? [])]),
        tsumogiri: [...this.spectatorTsumogiri],
        melds: state.players.map((id) => structuredClone(round.melds[id] ?? [])),
        riichi: state.players.map((id) =>
          round.riichi[id] === undefined ? undefined : round.riichi[id] - 1
        ),
        scores: state.players.map(
          (id) =>
            (roundResult
              ? state.scores
              : riichiScores(state.scores, Object.keys(round.riichi).map(Number))
            )[id]
        ),
        riichiSticks: state.riichiCount,
        indicators: this.engine.roundState?.getIndicatorTiles() ?? [],
        remaining: round.wall.length,
        turn: state.players.indexOf(this.engine.roundState?.getCurrentPlayer() ?? state.players[0]),
        drawn:
          draw?.type === 'egress_tileTaken'
            ? { seat: state.players.indexOf(draw.player), tile: draw.status.takenTile }
            : undefined,
        lastDiscard: this.spectatorLastDiscard,
        acting: this.spectatorCue,
        obtained: state.players.map((id) => [...(round.hands[id] ?? [])]),
      },
    };
  }

  private botSnapshot(player: number, action: EgressAction): BotSnapshot {
    const state = this.engine.state;
    const round = state.roundState;
    return {
      players: state.players,
      hand: round.hands[player] ?? [],
      drawnTile:
        action.type === 'egress_tileTaken' && action.player === player
          ? { player, tile: action.status.takenTile }
          : undefined,
      currentRound: state.currentRound,
      honbaCount: state.honbaCount,
      riichiCount: state.riichiCount,
      tilesRemaining: round.wall.length,
      scores: riichiScores(state.scores, Object.keys(round.riichi).map(Number)),
      discards: round.discards,
      melds: round.melds,
      riichi: round.riichi,
      indicators: this.engine.roundState?.getIndicators() ?? [],
      doraIndicatorTiles: this.engine.roundState?.getIndicatorTiles() ?? [],
      discardableTiles: discardableTiles(state, player, action),
      rules: {
        openTanyao: state.ruleset.kuitan,
        redFives: state.ruleset.akadora ? [19, 55, 91] : [],
        lastRound: state.ruleset.tonpuusen ? 3 : 7,
      },
    };
  }

  private publish(update: LiveMatchUpdate) {
    return this.client.publish(liveGameEgress(this.gameId), update);
  }

  private async sendSticker(player: number, stickerId: string) {
    await this.publishSticker(this.recordSticker(player, stickerId));
  }

  private recordSticker(player: number, stickerId: string): PlayerSticker {
    const sticker = { id: `${this.gameId}:${++this.stickerSequence}`, player, stickerId };
    this.recorder?.sticker(sticker);
    return sticker;
  }

  private async publishSticker(sticker: PlayerSticker) {
    this.lastSticker = sticker;
    await this.publish({ type: 'sticker', sticker });
    if (this.spectator && !this.spectatorFinished) await this.spectator.sticker(sticker);
  }

  private scheduleBotReaction(
    request: Request,
    reaction: PlayerIngressReaction,
    requestedAt: number
  ) {
    const delay = this.bots.find((bot) => bot.playerId === reaction.player)?.responseDelayMs ?? {
      min: 500,
      max: 2000,
    };
    const delayMs = delay.min + Math.floor(Math.random() * (delay.max - delay.min + 1));
    const timer = setTimeout(
      () => {
        this.botTimers.delete(request.requestId);
        const next = this.serial.then(async () => {
          if (
            this.ended ||
            this.pausedAt !== undefined ||
            this.pending.get(reaction.player)?.requestId !== request.requestId
          )
            return;
          const pending = this.pending.get(reaction.player)!;
          await this.accept(
            reaction.player,
            this.validReaction(pending, reaction)
              ? reaction
              : { type: 'pass', player: reaction.player }
          );
          await this.flush();
        });
        this.serial = next.catch(async (error: unknown) => {
          console.error('Bot response failed', this.gameId, error);
          await this.close();
        });
      },
      Math.max(0, delayMs - (Date.now() - requestedAt))
    );
    timer.unref?.();
    this.botTimers.set(request.requestId, timer);
  }

  private cancelLeaveTimer() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private timeoutReaction(player: number, request: Request): PlayerIngressReaction {
    return request.type === 'egress_endOfRoundConfirmation'
      ? { type: 'confirm', player }
      : request.type === 'egress_tileTaken' || request.type === 'meldDeclared'
        ? {
            type: 'discardTile',
            player,
            riichi: false,
            tile:
              request.type === 'egress_tileTaken'
                ? request.status.takenTile
                : Math.max(
                    ...(discardableTiles(this.engine.state, player, request) ??
                      this.engine.state.roundState.hands[player])
                  ),
          }
        : { type: 'pass', player };
  }

  private watchDisconnection(player: number) {
    if (this.automaticPlayers.has(player) || this.disconnectedTimers.has(player)) return;
    const timer = setTimeout(() => {
      this.disconnectedTimers.delete(player);
      const next = this.serial.then(async () => {
        if (this.ended || [...this.connections.values()].includes(player)) return;
        this.automaticPlayers.add(player);
        void this.onDisconnected?.(player).catch(console.error);
        const request = this.pending.get(player);
        if (request) {
          this.clocks.finish(player, Date.now());
          this.scheduleBotReaction(request, this.timeoutReaction(player, request), Date.now());
        }
        await this.snapshot();
      });
      this.serial = next.catch(console.error);
    }, tournamentGraceMs);
    timer.unref?.();
    this.disconnectedTimers.set(player, timer);
  }

  private startLeaveTimer() {
    this.cancelLeaveTimer();
    const timer = setTimeout(
      () => {
        const next = this.serial.then(async () => {
          if (this.timer !== timer) return;
          this.timer = undefined;
          if (
            this.info.friendly
              ? !this.connections.size
              : !this.started || (this.info.human !== undefined && !this.connections.size)
          )
            await this.close();
        });
        this.serial = next.catch(console.error);
      },
      this.info.friendly ? 60_000 : this.info.characterChallenge ? 10 * 60 * 1000 : 30_000
    );
    timer.unref?.();
    this.timer = timer;
  }

  private armTimers() {
    clearTimeout(this.decisionTimer);
    if (this.pausedAt !== undefined) return;
    const deadlines = [...this.pending.keys()].flatMap((player) => {
      const deadline = this.clocks.deadline(player);
      return deadline === undefined ? [] : [deadline];
    });
    if (!deadlines.length || this.ended) return;
    this.decisionTimer = setTimeout(
      () => {
        const next = this.serial.then(async () => {
          if (this.ended || this.pausedAt !== undefined || this.challengeSubmission) return;
          for (const [player, request] of [...this.pending]) {
            const deadline = this.clocks.deadline(player);
            if (deadline === undefined || Date.now() < deadline) continue;
            const reaction: PlayerIngressReaction =
              request.type === 'egress_endOfRoundConfirmation'
                ? { type: 'confirm', player }
                : request.type === 'egress_tileTaken' || request.type === 'meldDeclared'
                  ? {
                      type: 'discardTile',
                      player,
                      riichi: false,
                      tile:
                        request.type === 'egress_tileTaken'
                          ? request.status.takenTile
                          : Math.max(
                              ...(discardableTiles(this.engine.state, player, request) ??
                                this.engine.state.roundState.hands[player])
                            ),
                    }
                  : { type: 'pass', player };
            await this.accept(player, reaction);
          }
          await this.flush();
        });
        this.serial = next.catch(async (error: unknown) => {
          console.error('Match timer failed', this.gameId, error);
          await this.close();
        });
      },
      Math.max(0, Math.min(...deadlines) - Date.now())
    );
    this.decisionTimer.unref?.();
  }

  private async submitRatings(game?: ReplayGame) {
    if (!this.onRankedCompleted || !this.recorder) return;
    try {
      this.rankedPayload ??= {
        ...(this.info.friendly ? { friendly: true } : {}),
        ...(this.info.human !== undefined ? { practice: true } : {}),
        matchId: this.gameId,
        lobbyId: this.info.lobbyId,
        game: JSON.stringify(
          game ?? this.recorder.complete(this.gameId, this.engine.state, this.startedAt)
        ),
        players: this.info.players.map((personId) => {
          const profile = this.info.poolBots?.find((bot) => bot.id === personId);
          return {
            personId,
            startingScore: this.startingScores[personId],
            finalScore: this.engine.state.scores[personId],
            ...(profile
              ? { bot: { rating: profile.rating, rank: profile.rank, coins: profile.coins } }
              : {}),
          };
        }),
      };
      return await this.onRankedCompleted(this.rankedPayload);
    } catch (error) {
      console.error('Online rating persistence will be retried', this.gameId, error);
    }
  }

  async close() {
    if (this.ended) return this.finishClose();
    this.closing = true;
    this.cancelLeaveTimer();
    clearInterval(this.challengeHeartbeat);
    clearTimeout(this.decisionTimer);
    for (const timer of this.botTimers.values()) clearTimeout(timer);
    this.botTimers.clear();
    // Once closing starts, an ended/forfeited table must not block a new game
    // while durable rewards, rankings or replay delivery finish in the background.
    try {
      if (!(await releaseGamePlayers(this.client, this.gameId, this.info))) {
        // A retried tournament may have relaunched the same ID with a new owner.
        // Dispose this old owner without canceling its successor's feed or data.
        this.ended = true;
        this.cleanupDone = true;
        this.endPublished = true;
        for (const timer of this.disconnectedTimers.values()) clearTimeout(timer);
        this.disconnectedTimers.clear();
        this.bots.forEach((bot) => bot.disconnect());
        this.pending.clear();
        this.outbox.length = 0;
        this.botStickerOutbox.length = 0;
        await this.finishClose();
        return;
      }
    } catch (error) {
      this.retryClose(error);
      return;
    }
    clearInterval(this.challengeHeartbeat);
    if (this.info.characterChallenge && !this.challengeResult) {
      const challenge = this.info.characterChallenge;
      this.pausedAt ??= Date.now();
      clearTimeout(this.decisionTimer);
      for (const timer of this.botTimers.values()) clearTimeout(timer);
      this.botTimers.clear();
      this.challengeSubmission ??= {
        personId: this.info.human!,
        challengeId: challenge.id,
        matchId: this.gameId,
        playerScore: this.engine.state.scores[this.info.human!],
        targetScore: this.engine.state.scores[challenge.targetPlayer],
        forfeited: !this.finished,
      };
      try {
        if (!this.options.onChallengeCompleted)
          throw new Error('Challenge settlement is unavailable');
        this.challengeResult = await this.options.onChallengeCompleted(this.challengeSubmission);
      } catch (error) {
        console.error('Challenge persistence will be retried', this.gameId, error);
        clearTimeout(this.rankingRetry);
        this.rankingRetry = setTimeout(() => {
          const next = this.serial.then(() => this.close());
          this.serial = next.catch(console.error);
        }, 5000);
        this.rankingRetry.unref?.();
        return;
      }
    }
    if (this.finished && this.onRankedCompleted && !this.ratingChanges) {
      this.ratingChanges = await (this.ratingSubmission ?? this.submitRatings());
      this.ratingSubmission = undefined;
      if (!this.ratingChanges) {
        clearTimeout(this.rankingRetry);
        this.rankingRetry = setTimeout(() => {
          const next = this.serial.then(() => this.close());
          this.serial = next.catch(console.error);
        }, 5000);
        this.rankingRetry.unref?.();
        return;
      }
    }
    if (this.spectator && !this.spectatorFinished) {
      if (this.finished)
        await this.spectator.append({
          ...this.spectatorTable(),
          ended: true,
          result: {
            players: this.engine.state.players,
            scores: this.engine.state.scores,
            ...(this.onReplayCompleted ? { replayLink: replayLink(this.gameId) } : {}),
            ...(this.ratingChanges ? { ratingChanges: this.ratingChanges } : {}),
          },
        });
      else await this.spectator.cancel();
      this.spectatorFinished = true;
    }
    if (this.finished) await this.archiveCompleted();
    this.ended = true;
    clearTimeout(this.rankingRetry);
    this.cancelLeaveTimer();
    clearTimeout(this.decisionTimer);
    for (const timer of this.botTimers.values()) clearTimeout(timer);
    this.botTimers.clear();
    for (const timer of this.disconnectedTimers.values()) clearTimeout(timer);
    this.disconnectedTimers.clear();
    this.bots.forEach((bot) => bot.disconnect());
    this.pending.clear();
    this.outbox.length = 0;
    this.botStickerOutbox.length = 0;
    await this.finishClose();
  }

  private finishClose(): Promise<void> {
    this.finalizing ??= (async () => {
      try {
        if (!this.cleanupDone) {
          const owned = await releaseGame(this.client, this.gameId, this.info);
          if (!owned) this.endPublished = true;
          this.cleanupDone = true;
        }
        await this.stop?.();
        this.stop = undefined;
        if (!this.endPublished) {
          await this.publish({
            type: 'ended',
            ...(this.finished || this.challengeResult
              ? {
                  result: {
                    players: this.engine.state.players,
                    scores: this.engine.state.scores,
                    ...(this.challengeResult ? { characterChallenge: this.challengeResult } : {}),
                    ...(this.finished && this.onReplayCompleted
                      ? { replayLink: replayLink(this.gameId) }
                      : {}),
                    ...(this.ratingChanges ? { ratingChanges: this.ratingChanges } : {}),
                  },
                }
              : {}),
          });
          this.endPublished = true;
        }
        clearTimeout(this.rankingRetry);
      } catch (error) {
        this.retryClose(error);
      }
    })().finally(() => {
      this.finalizing = undefined;
    });
    return this.finalizing;
  }

  private retryClose(error: unknown) {
    console.error('Live match cleanup will be retried', this.gameId, error);
    clearTimeout(this.rankingRetry);
    this.rankingRetry = setTimeout(() => {
      const next = this.serial.then(() => this.close());
      this.serial = next.catch(console.error);
    }, 5000);
    this.rankingRetry.unref?.();
  }

  private async touchChallenge() {
    const challenge = this.info.characterChallenge;
    if (!challenge || this.ended || this.challengeSubmission) return;
    await this.options.onChallengeHeartbeat?.({
      personId: this.info.human!,
      challengeId: challenge.id,
      matchId: this.gameId,
      playerScore: this.engine.state.scores[this.info.human!],
      targetScore: this.engine.state.scores[challenge.targetPlayer],
      forfeited: true,
      expiresAt: (this.pausedAt ?? Date.now()) + 10 * 60_000,
    });
  }

  private async archiveCompleted() {
    if (!this.recorder) return;
    // Publish the same settled game to the replay and rating services while
    // players confirm the last round. Only the live spectator feed is delayed.
    const game =
      this.onReplayCompleted && !this.replaySaved
        ? this.recorder.complete(this.gameId, this.engine.state, this.startedAt)
        : undefined;
    if (this.onRankedCompleted && !this.ratingChanges) {
      this.ratingSubmission ??= this.submitRatings(game);
    }
    if (this.onReplayCompleted && game) {
      await this.onReplayCompleted(game);
      this.replaySaved = true;
    }
    if (this.onCompleted && !this.archived) {
      await this.onCompleted({
        eventId: this.info.lobbyId,
        matchId: this.gameId,
        playerIds: this.info.players,
        rounds: this.completedRounds,
        history: JSON.stringify({ version: 1, players: this.info.players, entries: this.history }),
        startedAt: this.startedAt,
        finishedAt: new Date().toISOString(),
        startingPoints: this.engine.state.ruleset.startPoints,
        replayLink: this.onReplayCompleted ? replayLink(this.gameId) : '',
      });
      this.archived = true;
    }
  }
}
