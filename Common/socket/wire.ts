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

import { snapshotEvent, SnapshotReceiver } from './snapshot';

/** Versioned wire-only names. Keep domain contracts readable and deploy both ends together. */
const marker = '~2';
export const batchEvent = '~batch';
export const maxBatchEvents = 32;
export const batchDelayMs = 4;

// Every alias is injective; unknown literal aliases are escaped instead of misinterpreted.
const fields: Record<string, string> = {
  action: 'a', // Authoritative game action.
  player: 'p', // Acting participant ID.
  playerId: 'i', // Participant ID in notifications.
  players: 'ps', // Seat-ordered participant IDs.
  personId: 'pi', // Authenticated account or guest ID.
  authToken: 'at', // Authentication credential, unchanged in meaning.
  requestId: 'q', // Server-owned decision window ID.
  inResponseTo: 'r', // Decision reference carried by a client reaction.
  matchId: 'm', // Session UUID.
  syncId: 'sy', // Explicit foreground-recovery correlation ID.
  status: 's', // Available reactions or result status.
  type: 't', // Action, meld, or result kind.
  hand: 'h', // Recipient's concealed physical tiles.
  handsLengths: 'hl', // Public concealed-hand lengths.
  discards: 'd', // Public rivers by participant.
  melds: 'ms', // Public melds by participant.
  meld: 'md', // One declared meld.
  riichi: 'rj', // Declaration or public declaration positions.
  scores: 'sc', // Integer scores by participant.
  currentRound: 'cr', // Zero-based round index.
  currentPlayer: 'cp', // Active participant ID.
  currentMoveIdx: 'cm', // Authoritative move index.
  honbaCount: 'hc', // Repeat counter.
  riichiCount: 'rc', // Riichi pool count.
  indicators: 'in', // Revealed dora indicator tiles.
  tilesRemaining: 'tr', // Remaining live-wall tile count.
  timing: 'tm', // Authoritative decision timing.
  serverNow: 'sn', // Server wall-clock timestamp.
  turnMs: 'tu', // Base decision duration.
  reserveMs: 're', // Remaining decision reserve.
  clocks: 'cl', // Active decision clocks by participant.
  kind: 'k', // Decision or round-results clock kind.
  startedAt: 'sa', // Initial clock or session start.
  presentedAt: 'pa', // Presentation acknowledgement time.
  expiresAt: 'ex', // Absolute authoritative deadline.
  drawnTile: 'dt', // Current draw; hidden opponents retain -1.
  tile: 'ti', // Physical tile ID.
  takenTile: 'tt', // Newly drawn physical tile ID.
  discardedTile: 'di', // Discarded physical tile ID.
  tileIds: 'ts', // Physical tiles forming a meld.
  takenId: 'ta', // Called physical tile ID.
  takenFrom: 'tf', // Discarding participant ID.
  isFuriten: 'fu', // Recipient's authoritative furiten flag.
  redDora: 'rd', // Red-five rule flag.
  discardableTiles: 'da', // Legal physical discard IDs.
  discardWaits: 'dw', // Waits for each legal discard.
  canRon: 'rn', // Ron availability.
  canTsumo: 'zu', // Tsumo availability.
  canRiichi: 'ri', // Riichi discard choices.
  canKan: 'ka', // Kan availability or choices.
  canAnkan: 'ak', // Closed-kan physical tile combinations.
  canShominkan: 'sm', // Added-kan physical tile choices.
  canPon: 'po', // Pon tile combinations.
  canChi: 'ch', // Chi tile combinations.
  canAbort: 'ab', // Nine-terminals abort availability.
  cosmetics: 'co', // Public participant cosmetics.
  riichiStick: 'cs', // Allowlisted riichi-stick cosmetic ID.
  stickerAccess: 'st', // Recipient's unlocked sticker catalogue.
  botPlayers: 'bp', // Authoritative bot participant IDs.
  poolBots: 'pb', // Public common-lobby bot profiles.
  automaticPlay: 'au', // Server-forced automatic-play state.
  greeting: 'gr', // Pre-deal readiness state.
  readyPlayers: 'rp', // Participants ready for the deal.
  roundResult: 'rr', // Current settlement and confirmation.
  confirmed: 'cf', // Recipient's result confirmation.
  settlement: 'se', // Score and riichi-pool settlement.
  revealedHands: 'rh', // Hands publicly revealed by the result.
  winningTile: 'wt', // Physical winning tile.
  waits: 'wa', // Winning tile types and scoring.
  tileType: 'ty', // Mahjong tile type, not a physical copy.
  han: 'ha', // Hand fan value.
  yakuman: 'ya', // Yakuman multiplier.
  disableWaitPopups: 'wp', // Event rule disabling wait assistance.
  doraHighlights: 'dh', // Event rule enabling dora highlights.
  waitPopups: 'wu', // Event rule enabling wait assistance.
  firstTake: 'ft', // First-draw eligibility for special declarations.
  isRiichi: 'ir', // Riichi declaration discard.
  isTsumogiri: 'it', // Discard came directly from the draw.
  lobby: 'l', // Lobby ID in player commands.
  lobbyId: 'li', // Lobby ID in spectator metadata.
  usersOnline: 'uo', // Online lobby participant count.
  usersWaiting: 'uw', // Matchmaking queue length.
  message: 'me', // Literal chat or error text.
  title: 'tl', // Literal public nickname.
  from: 'fr', // Message sender ID.
  muted: 'mu', // Lobby mute state.
  canModerate: 'mo', // Current event moderation permission.
  success: 'ok', // Command or authentication outcome.
  withAi: 'ai', // Explicit practice-match flag.
  probe: 'pr', // Temporary guest credential probe.
  stickerId: 'si', // Allowed sticker identifier.
  sticker: 'sk', // One presented sticker.
  characterId: 'ci', // Character or outfit identifier.
  bondUnlocked: 'bu', // Unlocked bonded outfit.
  id: 'id', // Probe, profile or challenge identifier.
  sentAt: 'so', // Probe send timestamp.
  clientReceivedAt: 'ca', // Client probe-receipt timestamp.
  rttMs: 'rt', // Measured round-trip latency.
  result: 'rs', // Completed session result.
  entries: 'es', // Ordered spectator records.
  entry: 'en', // Initial spectator record.
  sequence: 'sq', // Spectator feed sequence number.
  at: 'at0', // Spectator presentation timestamp.
  state: 'ss', // Full public spectator state.
  patch: 'sp', // Public spectator delta.
  frame: 'sf', // Public physical table state.
};
const expandedFields = new Map(Object.entries(fields).map(([name, alias]) => [alias, name]));
if (expandedFields.size !== Object.keys(fields).length) throw new Error('Duplicate wire alias');

// Append only within this protocol version; indices are one-byte MessagePack integers.
const events = [
  batchEvent,
  snapshotEvent,
  'clientAuth',
  'clientAuthResult',
  'gameSnapshot',
  'matchReady',
  'matchEnded',
  'tileTaken',
  'tileTakenByOther',
  'tileDiscarded',
  'meldDeclared',
  'ankanDeclared',
  'shominkanDeclared',
  'tableState',
  'handReady',
  'deadWallReady',
  'playersReady',
  'endOfRoundConfirmation',
  'finalDataReady',
  'ronDeclared',
  'tsumoDeclared',
  'abortDeclared',
  'drawDeclared',
  'decisionPresented',
  'discardTile',
  'pass',
  'confirm',
  'declareMeld',
  'declareRon',
  'declareTsumo',
  'declareKyushukyuhai',
  'latencyProbe',
  'latencyReply',
  'connectionQuality',
  'gameReady',
  'syncGame',
  'readyToPlay',
  'enterLobby',
  'exitLobby',
  'lobbyEntered',
  'lobbyExited',
  'lobbyChangeStats',
  'lobbyChatMessage',
  'lobbyChatModeration',
  'lobbyOnlinePlayers',
  'lobbyPlayerMuteChanged',
  'lobbyModerationFailed',
  'getLobbyOnlinePlayers',
  'setLobbyChatMute',
  'requestMatchmaking',
  'cancelMatchmaking',
  'matchmakingRequested',
  'matchmakingCancelled',
  'matchmakingFailed',
  'chatLobbyFailed',
  'enterLobbyFailed',
  'exitLobbyFailed',
  'playerCosmetics',
  'updateCosmetics',
  'playerSticker',
  'sendSticker',
  'leaveAiMatch',
  'leaveCharacterChallenge',
  'tournamentLobby',
  'tournamentReady',
  'tournamentUnready',
  'spectatorList',
  'spectatorJoin',
  'spectatorLeave',
  'spectatorGames',
  'spectatorStatus',
  'spectatorEntries',
  'spectatorError',
];
const eventCodes = new Map(events.map((name, index) => [name, index]));
export const batchableEvents = new Set([
  snapshotEvent,
  'gameSnapshot',
  'tileTaken',
  'tileTakenByOther',
  'tileDiscarded',
  'meldDeclared',
  'ankanDeclared',
  'shominkanDeclared',
  'tableState',
  'handReady',
  'deadWallReady',
  'playersReady',
  'endOfRoundConfirmation',
  'finalDataReady',
  'ronDeclared',
  'tsumoDeclared',
  'abortDeclared',
  'drawDeclared',
]);

function transform(value: unknown, encode: boolean): unknown {
  if (Array.isArray(value)) return value.map((item) => transform(item, encode));
  if (
    !value ||
    typeof value !== 'object' ||
    (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
  )
    return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      const name = encode
        ? Object.hasOwn(fields, key)
          ? fields[key]
          : expandedFields.has(key) || key.startsWith('~') || key === '__proto__'
            ? '~' + key
            : key
        : key.startsWith('~')
          ? key.slice(1)
          : (expandedFields.get(key) ?? key);
      return [name, transform(item, encode)];
    })
  );
}

/** Live owners retain the request; do not echo private hand/status data back to them. */
export function responseReference<T extends object>(action: T): T | { requestId: number } {
  return 'requestId' in action &&
    typeof action.requestId === 'number' &&
    Number.isSafeInteger(action.requestId)
    ? { requestId: action.requestId }
    : action;
}

type Packet = { type: number; nsp: string; id?: number; data?: unknown };
type BaseParser = {
  protocol: number;
  Encoder: new () => { encode(packet: unknown): unknown };
  Decoder: new () => {
    add(data: unknown): void;
    destroy(): void;
    emit(event: string, ...args: unknown[]): unknown;
    on(event: string, listener: (...args: any[]) => void): unknown;
    removeListener(event: string, listener: (...args: any[]) => void): unknown;
  };
};

/** Preserve Socket.IO control packets, binary payloads and acknowledgements. */
export function createSocketParser(base: BaseParser, server = false) {
  class Encoder extends base.Encoder {
    override encode(packet: Packet) {
      if (packet.type !== 2 || !Array.isArray(packet.data) || typeof packet.data[0] !== 'string')
        return super.encode(packet) as Uint8Array[];
      const [event, ...args] = packet.data;
      if (event === batchEvent && Array.isArray(args[0]))
        args[0] = args[0].map((item) =>
          Array.isArray(item) ? [eventCodes.get(item[0]) ?? item[0], ...item.slice(1)] : item
        );
      return super.encode({
        ...packet,
        data: [
          marker,
          eventCodes.get(event) ?? event,
          ...args.map((item) => transform(item, true)),
        ],
      }) as Uint8Array[];
    }
  }
  class Decoder extends base.Decoder {
    private readonly snapshots = new Map<string, SnapshotReceiver>();
    override emit(event: string, ...args: unknown[]) {
      if (event !== 'decoded') {
        super.emit(event, ...args);
        return this;
      }
      const packet = args[0] as Packet;
      if (packet.type === 1) this.snapshots.delete(packet.nsp);
      if (packet.type !== 2 || !Array.isArray(packet.data)) {
        super.emit(event, packet);
        return this;
      }
      let data = packet.data;
      if (data[0] === marker) {
        const name = typeof data[1] === 'number' ? events[data[1]] : data[1];
        if (typeof name !== 'string') throw new Error('Unknown wire event');
        data = [name, ...data.slice(2).map((item) => transform(item, false))];
      }
      // Only trusted server output may use stateful frames or event batches.
      if (server && (data[0] === snapshotEvent || data[0] === batchEvent))
        throw new Error('Unexpected server-only wire event');
      const deliver = (item: unknown[]) => {
        if (item[0] === snapshotEvent) {
          let receiver = this.snapshots.get(packet.nsp);
          if (!receiver) this.snapshots.set(packet.nsp, (receiver = new SnapshotReceiver()));
          item = ['gameSnapshot', receiver.apply(item[1])];
        }
        if (item[0] === 'matchEnded') this.snapshots.delete(packet.nsp);
        super.emit(event, { ...packet, data: item });
      };
      if (data[0] === batchEvent) {
        const batch = Array.isArray(data[1])
          ? data[1].map((item) =>
              Array.isArray(item)
                ? [typeof item[0] === 'number' ? events[item[0]] : item[0], ...item.slice(1)]
                : item
            )
          : data[1];
        if (
          packet.id !== undefined ||
          !Array.isArray(batch) ||
          !batch.length ||
          batch.length > maxBatchEvents ||
          batch.some(
            (item) => !Array.isArray(item) || item.length !== 2 || !batchableEvents.has(item[0])
          )
        )
          throw new Error('Invalid event batch');
        for (const item of batch) deliver(item);
      } else deliver(data);
      return this;
    }
    override destroy() {
      this.snapshots.clear();
      super.destroy();
    }
  }
  return { protocol: base.protocol, Encoder, Decoder };
}
