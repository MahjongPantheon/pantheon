import { SessionStatus } from 'tsclients/proto/atoms.pb.js';
import {
  GamesGetSessionOverviewResponseJSON,
  PlayersGetLastRoundResponseJSON,
  StreamVisualSettingsJSON,
} from 'tsclients/proto/mimir.pb.js';
import { GHOST_PLAYER_ID } from '../../../../Common/constants.js';
import { EventEntity } from '../../entities/Event.entity.js';
import { EventRegisteredPlayersEntity } from '../../entities/EventRegisteredPlayers.entity.js';
import { EventStreamEntity } from '../../entities/EventStream.entity.js';
import { RoundEntity } from '../../entities/Round.entity.js';
import { RulesetEntity } from '../../entities/Ruleset.entity.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import type { Repository } from '../../services/Repository.js';
import { Model } from '../Model.js';
import { PlayerInSessionModel } from '../PlayerInSessionModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { RoundModel } from '../RoundModel.js';
import { SessionModel } from '../SessionModel.js';
import { StreamModel } from '../StreamModel.js';

function fixture() {
  const personId = 7;
  const event = Object.assign(new EventEntity(), {
    id: 42,
    allowViewOtherTables: 0,
    ruleset: RulesetEntity.createRuleset('ema'),
  });
  const session = Object.assign(new SessionEntity(), {
    id: 1,
    event,
    representationalHash: 'table',
    status: SessionStatus.SESSION_STATUS_INPROGRESS,
  });
  const stream = Object.assign(new EventStreamEntity(), {
    eventId: event.id,
    personId,
    session,
    readKey: '00000000-0000-0000-0000-000000000001',
    settings: StreamVisualSettingsJSON.decode('{"resultTimeoutSeconds":10}'),
    roundId: 1,
  });
  const registrations: EventRegisteredPlayersEntity[] = [];
  const em = {
    transactional: (work: () => Promise<unknown>) => work(),
    findOne: async (entity: unknown) => {
      if (entity === EventEntity) return event;
      if (entity === EventStreamEntity) return stream;
      if (entity === SessionEntity) return session;
      return null;
    },
    find: async (entity: unknown) => (entity === EventRegisteredPlayersEntity ? registrations : []),
  };
  const observers = { observers: [{ personId }] };
  const repo = {
    em,
    meta: { personId },
    frey: {
      GetEventObservers: async () => observers,
      GetEventObserversInternal: async () => observers,
      GetEventAdmins: async () => ({ admins: [] }),
      GetSuperadminFlag: async () => ({ isAdmin: false }),
    },
  } as unknown as Repository;
  const sessions = Model.getModel(repo, SessionModel);
  const activeSessions = vi.spyOn(sessions, 'findByPlayerAndEvent').mockResolvedValue([]);
  const overview = vi
    .spyOn(sessions, 'getSessionOverview')
    .mockResolvedValue(GamesGetSessionOverviewResponseJSON.decode('{"state":{},"timerState":{}}'));
  const latestRound = vi.spyOn(Model.getModel(repo, RoundModel), 'findLastInSession');
  latestRound.mockResolvedValue(null);
  const rounds = Model.getModel(repo, PlayerInSessionModel);
  vi.spyOn(rounds, '_getAllRounds').mockResolvedValue({ rounds: [] });
  vi.spyOn(rounds, '_getLastRoundCommon').mockResolvedValue(
    PlayersGetLastRoundResponseJSON.decode('{"round":{}}')
  );
  vi.spyOn(Model.getModel(repo, PlayerModel), 'isEventAdmin').mockResolvedValue(false);
  const model = Model.getModel(repo, StreamModel);
  return { model, event, session, stream, registrations, activeSessions, overview, latestRound };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it('keeps the result visible for a persisted UTC round in a non-UTC process', async () => {
  vi.stubEnv('TZ', 'Europe/Berlin');
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-07-01T12:00:02Z'));
  const { model, event, stream, latestRound } = fixture();
  latestRound.mockResolvedValue(
    Object.assign(new RoundEntity(), { id: 1, endDate: '2026-07-01 12:00:00' })
  );

  const snapshot = await model.getSnapshot(event.id, stream.readKey);

  expect(snapshot.resultRemainingMs).toBe(8000);
});

it('omits the ghost seat from sanma observation and broadcast views', async () => {
  const { model, event, session, stream, overview } = fixture();
  overview.mockResolvedValue(
    GamesGetSessionOverviewResponseJSON.decode(
      JSON.stringify({
        state: { roundIndex: 4 },
        timerState: {},
        players: [1, 2, 3, GHOST_PLAYER_ID].map((id) => ({ id })),
      })
    )
  );

  const observed = await model.getObservedTable(event.id, session.representationalHash);
  const snapshot = await model.getSnapshot(event.id, stream.readKey);

  expect(observed.view?.table?.players.map(({ id }) => id)).toEqual([1, 2, 3]);
  expect(snapshot.view?.table?.players.map(({ id }) => id)).toEqual([1, 2, 3]);
});

it('honors the other-table restriction while the observer plays as a replacement', async () => {
  const { model, event, session, stream, registrations, activeSessions } = fixture();
  registrations.push(
    Object.assign(new EventRegisteredPlayersEntity(), {
      playerId: 10,
      replacementId: stream.personId,
    }),
    Object.assign(new EventRegisteredPlayersEntity(), {
      playerId: 11,
      replacementId: stream.personId,
    })
  );
  activeSessions.mockImplementation(async (ids) => ([ids].flat().includes(10) ? [session] : []));

  await expect(model.getControl(event.id)).rejects.toMatchObject({
    code: 'permission_denied',
    msg: 'Viewing other tables is not allowed while playing',
  });
  await expect(model.getSnapshot(event.id, stream.readKey)).rejects.toMatchObject({
    code: 'not_found',
    msg: 'Stream not found',
  });

  event.allowViewOtherTables = 1;
  await expect(model.getControl(event.id)).resolves.toMatchObject({ readKey: stream.readKey });
  await expect(model.getSnapshot(event.id, stream.readKey)).resolves.toHaveProperty('view');
});
