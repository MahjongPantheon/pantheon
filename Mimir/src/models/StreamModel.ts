import { randomUUID } from 'node:crypto';
import { IsolationLevel, LockMode, TransactionPropagation } from '@mikro-orm/core';
import moment from 'moment';
import { SessionStatus, TournamentGamesStatus } from 'tsclients/proto/atoms.pb.js';
import type {
  EventsGetObservedTableResponse,
  EventsGetObservedTablesResponse,
  EventsGetStreamSnapshotResponse,
  EventsUpdateStreamControlPayload,
  StreamControl,
  StreamTableState,
  StreamVisualSettings,
} from 'tsclients/proto/mimir.pb.js';
import { TwirpError } from 'twirpscript';
import {
  GHOST_PLAYER_ID,
  MAX_STREAM_DORA_TILE_COPIES,
  MAX_STREAM_DORA_TILES,
} from '../../../Common/constants.js';
import { EventEntity } from '../entities/Event.entity.js';
import { EventStreamEntity } from '../entities/EventStream.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { ActionNotAllowedError, InvalidInputError, NotFoundError } from '../helpers/errors.js';
import { SessionState } from '../helpers/SessionState.js';
import { EventRegistrationModel } from './EventRegistrationModel.js';
import { Model } from './Model.js';
import { PlayerInSessionModel } from './PlayerInSessionModel.js';
import { PlayerModel } from './PlayerModel.js';
import { RoundModel } from './RoundModel.js';
import { SessionModel } from './SessionModel.js';

const selectable = [SessionStatus.SESSION_STATUS_PLANNED, SessionStatus.SESSION_STATUS_INPROGRESS];

function limitDoraTileCopies(tiles: number[]) {
  const counts = new Map<number, number>();
  return tiles.filter((tile) => {
    const count = counts.get(tile) ?? 0;
    if (count >= MAX_STREAM_DORA_TILE_COPIES) return false;
    counts.set(tile, count + 1);
    return true;
  });
}

const defaultSettings: StreamVisualSettings = {
  opacity: 80,
  rotation: 0,
  mirror: false,
  scoreFromZero: false,
  fullScore: false,
  doraIndicators: true,
  showResults: true,
  resultTimeoutSeconds: 10,
  doraTiles: [],
  riichiPlayerIds: [],
  twoCameraLayout: false,
  forceShowResults: false,
};

function isPlanned(session: SessionEntity, event: EventEntity) {
  return (
    session.status === SessionStatus.SESSION_STATUS_PLANNED ||
    (session.status === SessionStatus.SESSION_STATUS_INPROGRESS &&
      session.tableIndex != null &&
      event.gamesStatus === TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_SEATING_READY)
  );
}

export class StreamModel extends Model {
  async getObservedTables(eventId: number): Promise<EventsGetObservedTablesResponse> {
    const { event } = await this.requireObservation(eventId);
    const sessions = (
      await this.getModel(SessionModel).findByEventAndStatus([eventId], selectable)
    ).filter((session) => !!session.representationalHash);
    if (!sessions.length) return { tables: [] };

    const {
      playersData: { players, replaceMap },
      playerBySession,
    } = await this.getModel(PlayerModel).findPlayersForSessions(
      sessions.map((session) => session.representationalHash!),
      true,
      eventId
    );
    const names = new Map(players.map((player) => [player.id, player.title]));
    const seats = new Map<number, number[]>();
    for (const [playerId, sessionId] of playerBySession) {
      if (playerId === GHOST_PLAYER_ID) continue;
      const ids = seats.get(sessionId) ?? [];
      ids.push(playerId);
      seats.set(sessionId, ids);
    }
    const tables = sessions.map((session) => {
      const ids = seats.get(session.id) ?? [];
      const scores = new SessionState(event.ruleset, ids, session.intermediateResults).getScores();
      return {
        sessionHash: session.representationalHash!,
        tableIndex: session.tableIndex,
        planned: isPlanned(session, event),
        players: ids.map((id) => ({
          id,
          title: replaceMap.get(id)?.title ?? names.get(id) ?? '',
          score: scores[id] ?? event.ruleset.rules.startPoints,
        })),
      };
    });
    tables.sort((a, b) => (a.tableIndex ?? Infinity) - (b.tableIndex ?? Infinity));
    return { tables };
  }

  async getObservedTable(
    eventId: number,
    sessionHash: string
  ): Promise<EventsGetObservedTableResponse> {
    await this.requireObservation(eventId);
    return this.repo.em.transactional(
      async () => {
        const session = await this.findTable(eventId, sessionHash);
        if (!session) throw new NotFoundError('Table not found');
        const view = await this.getView(session);
        const { rounds } = await this.getModel(PlayerInSessionModel)._getAllRounds(session, true);
        return { view, rounds };
      },
      { isolationLevel: IsolationLevel.REPEATABLE_READ }
    );
  }

  async getControl(eventId: number): Promise<StreamControl> {
    const { personId } = await this.requireObservation(eventId);
    const stream = await this.repo.em.findOne(
      EventStreamEntity,
      { eventId, personId },
      {
        populate: ['session'],
      }
    );
    const lastRound =
      stream?.session && (await this.getModel(RoundModel).findLastInSession(stream.session.id));
    return this.toControl(stream, lastRound?.id ?? 0);
  }

  async updateControl(payload: EventsUpdateStreamControlPayload): Promise<StreamControl> {
    const { eventId, sessionHash, settings, expectedRevision, rotateKey, roundId } = payload;
    const { personId } = await this.requireObservation(eventId);
    if (
      !settings ||
      settings.opacity < 0 ||
      settings.opacity > 100 ||
      settings.rotation < 0 ||
      settings.rotation > 3 ||
      settings.resultTimeoutSeconds < 0 ||
      settings.resultTimeoutSeconds > 60 ||
      settings.doraTiles.length > MAX_STREAM_DORA_TILES ||
      settings.doraTiles.some((tile) => tile < 1 || tile > 37) ||
      limitDoraTileCopies(settings.doraTiles).length !== settings.doraTiles.length ||
      settings.riichiPlayerIds.length > 4
    ) {
      throw new InvalidInputError('Invalid overlay settings');
    }

    return this.repo.em.transactional(
      async () => {
        // The event row also serializes the first write, before a configuration row exists.
        if (
          !(await this.repo.em.findOne(EventEntity, eventId, {
            lockMode: LockMode.PESSIMISTIC_WRITE,
          }))
        ) {
          throw new NotFoundError('Event not found');
        }
        const stored = await this.repo.em.findOne(
          EventStreamEntity,
          { eventId, personId },
          {
            populate: ['session'],
          }
        );
        if ((stored?.revision ?? 0) !== expectedRevision) {
          throw new TwirpError({ code: 'aborted', msg: 'Stream settings have changed' });
        }
        const session = sessionHash ? await this.findTable(eventId, sessionHash) : null;
        if (
          sessionHash &&
          (!session ||
            (!selectable.some((status) => status === session.status) &&
              stored?.session?.id !== session.id))
        ) {
          throw new InvalidInputError('Choose an active or planned table in this event');
        }
        const lastRound =
          session && (await this.getModel(RoundModel).findLastInSession(session.id));
        const currentRoundId = lastRound?.id ?? 0;
        const next =
          stored ??
          this.repo.em.create(EventStreamEntity, {
            eventId,
            personId,
            session: null,
            readKey: randomUUID(),
            settings: defaultSettings,
            revision: 0,
            roundId: 0,
          });
        const canUseRoundSettings =
          session && next.session?.id === session.id && roundId === currentRoundId;
        next.settings = {
          ...settings,
          doraTiles: canUseRoundSettings ? settings.doraTiles : [],
          riichiPlayerIds: canUseRoundSettings
            ? [...new Set(settings.riichiPlayerIds)].filter(
                (id) => session.players.find((seat) => seat.playerId === id) !== undefined
              )
            : [],
        };
        next.session = session;
        next.roundId = currentRoundId;
        next.revision++;
        if (rotateKey && stored) next.readKey = randomUUID();
        this.repo.em.persist(next);
        return this.toControl(next, currentRoundId);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getSnapshot(eventId: number, readKey: string): Promise<EventsGetStreamSnapshotResponse> {
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(readKey)) {
      throw new NotFoundError('Stream not found');
    }
    return this.repo.em.transactional(
      async () => {
        const stream = await this.repo.em.findOne(
          EventStreamEntity,
          { eventId, readKey, personId: { $gt: 0 } },
          {
            populate: ['session', 'session.event', 'session.event.ruleset'],
          }
        );
        if (!stream || !(await this.canReadBroadcast(eventId, stream.personId))) {
          throw new NotFoundError('Stream not found');
        }
        const session = stream.session;
        if (!session || session.status === SessionStatus.SESSION_STATUS_CANCELLED) {
          return { settings: this.settingsForRound(stream, -1), roundId: 0 };
        }
        const round = await this.getModel(RoundModel).findLastInSession(session.id);
        const lastRound =
          round &&
          (await this.getModel(PlayerInSessionModel)._getLastRoundCommon(session, round)).round;
        const roundId = round?.id ?? 0;
        const settings = this.settingsForRound(stream, roundId);
        const duration = settings.resultTimeoutSeconds * 1000;
        const endedAt = round?.endDate
          ? moment.utc(round.endDate, moment.ISO_8601, true).valueOf()
          : NaN;
        return {
          view: await this.getView(session),
          lastRound:
            lastRound && !round?.lastSessionState ? { ...lastRound, scoresDelta: [] } : lastRound,
          roundId,
          settings,
          resultRemainingMs:
            lastRound && duration > 0
              ? Number.isFinite(endedAt)
                ? Math.min(duration, Math.max(0, endedAt + duration - Date.now()))
                : 0
              : undefined,
        };
      },
      { isolationLevel: IsolationLevel.REPEATABLE_READ }
    );
  }

  private async getView(session: SessionEntity): Promise<StreamTableState> {
    const sessionHash = session.representationalHash!;
    const overview = await this.getModel(SessionModel).getSessionOverview(
      sessionHash,
      session.event.id
    );
    return {
      table: {
        sessionHash,
        tableIndex: session.tableIndex,
        planned: isPlanned(session, session.event),
        players: overview.players
          .filter(({ id }) => id !== GHOST_PLAYER_ID)
          .map(({ id, title, score }) => ({ id, title, score })),
      },
      state: overview.state,
      timer: overview.timerState,
      status:
        Object.values(SessionStatus).find(
          (status): status is SessionStatus =>
            typeof status === 'string' && status === session.status
        ) ?? SessionStatus.SESSION_STATUS_UNSPECIFIED,
      startPoints: session.event.ruleset.rules.startPoints,
    };
  }

  private async findTable(eventId: number, sessionHash: string) {
    return this.repo.em.findOne(
      SessionEntity,
      {
        event: eventId,
        representationalHash: sessionHash,
        status: { $ne: SessionStatus.SESSION_STATUS_CANCELLED },
      },
      { populate: ['event.ruleset', 'players'] }
    );
  }

  private async getEvent(eventId: number) {
    const event = await this.repo.em.findOne(EventEntity, eventId, { populate: ['ruleset'] });
    if (!event) throw new NotFoundError('Event not found');
    return event;
  }

  private async requireObservation(eventId: number) {
    const personId = this.repo.meta.personId;
    if (!personId) throw new ActionNotAllowedError('Event observation is restricted');
    const isAdmin = await this.getModel(PlayerModel).isEventAdmin(eventId);
    if (!isAdmin) {
      const { observers } = await this.repo.frey.GetEventObservers({ eventId });
      if (!observers.some((observer) => observer.personId === personId)) {
        throw new ActionNotAllowedError('Event observation is restricted');
      }
    }
    const event = await this.getEvent(eventId);
    if (!isAdmin && !(await this.canViewOtherTables(event, personId))) {
      throw new ActionNotAllowedError('Viewing other tables is not allowed while playing');
    }
    return { event, personId };
  }

  private async canReadBroadcast(eventId: number, personId: number) {
    const [superadmin, { admins }] = await Promise.all([
      this.repo.frey.GetSuperadminFlag({ personId }),
      this.repo.frey.GetEventAdmins({ eventId }),
    ]);
    if (superadmin.isAdmin || admins.some((admin) => admin.personId === personId)) return true;
    const { observers } = await this.repo.frey.GetEventObserversInternal({ eventId });
    return (
      observers.some((observer) => observer.personId === personId) &&
      (await this.canViewOtherTables(await this.getEvent(eventId), personId))
    );
  }

  private async canViewOtherTables(event: EventEntity, personId: number) {
    if (event.allowViewOtherTables) return true;
    const replacements = await this.getModel(EventRegistrationModel).findByReplacementAndEvent(
      personId,
      event.id
    );
    const sessions = await this.getModel(SessionModel).findByPlayerAndEvent(
      [personId, ...replacements.map(({ playerId }) => playerId)],
      event.id,
      SessionStatus.SESSION_STATUS_INPROGRESS
    );
    return sessions.length === 0;
  }

  private settingsForRound(stream: EventStreamEntity, roundId: number): StreamVisualSettings {
    return stream.roundId === roundId
      ? {
          ...stream.settings,
          doraTiles: limitDoraTileCopies(stream.settings.doraTiles).slice(0, MAX_STREAM_DORA_TILES),
        }
      : {
          ...stream.settings,
          doraTiles: [],
          riichiPlayerIds: [],
        };
  }

  private toControl(stream: EventStreamEntity | null, roundId: number): StreamControl {
    return {
      readKey: stream?.readKey ?? '',
      sessionHash:
        stream?.session?.status === SessionStatus.SESSION_STATUS_CANCELLED
          ? ''
          : (stream?.session?.representationalHash ?? ''),
      settings: stream
        ? this.settingsForRound(stream, stream.session ? roundId : -1)
        : defaultSettings,
      revision: stream?.revision ?? 0,
      roundId,
    };
  }
}
