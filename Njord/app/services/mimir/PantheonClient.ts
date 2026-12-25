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

import { fetchWithBackoff, retryableRpc } from '../../../../Common/httpRetry';
import {
  GetPantheonEventConfig,
  ListPantheonTournaments,
  GetPantheonTournamentLobby,
  SetPantheonTournamentReady,
  UnsetPantheonTournamentReady,
  AdvancePantheonTournament,
  ReportPantheonTournamentDisconnect,
  type PantheonTournamentState,
  type PantheonTournamentPlayerPayload,
  type PantheonTournamentAdvancePayload,
  type PantheonTournamentDisconnectPayload,
  RecordPantheonSession,
  type PantheonSessionPayload,
} from 'tsclients/proto/mimir.pb';
import type { RulesetConfig } from 'tsclients/proto/atoms.pb';
import type { ClientConfiguration } from 'twirpscript';

export interface PantheonEvents {
  config(eventId: number, playerIds: number[], lobbyOnly?: boolean): Promise<RulesetConfig>;
  spectatorDelay?(eventId: number, playerIds: number[]): Promise<number>;
  record(data: PantheonSessionPayload): Promise<unknown>;
  tournamentLobby?(payload: PantheonTournamentPlayerPayload): Promise<PantheonTournamentState>;
  tournamentReady?(payload: PantheonTournamentPlayerPayload): Promise<PantheonTournamentState>;
  tournamentUnready?(payload: PantheonTournamentPlayerPayload): Promise<PantheonTournamentState>;
  listTournaments?(): Promise<{ tournaments: PantheonTournamentState[] }>;
  advanceTournament?(payload: PantheonTournamentAdvancePayload): Promise<PantheonTournamentState>;
  tournamentDisconnected?(payload: PantheonTournamentDisconnectPayload): Promise<unknown>;
}

export class PantheonClient implements PantheonEvents {
  private readonly configuration: ClientConfiguration;
  constructor(env: Record<string, string | undefined>) {
    this.configuration = {
      prefix: '/v2',
      baseURL: env.MIMIR_URL_INTERNAL ?? env.MIMIR_URL ?? 'http://mimir.pantheon.internal',
      rpcTransport: (url, options) =>
        fetchWithBackoff(
          () =>
            fetch(url, {
              ...options,
              headers: {
                ...options.headers,
                'X-Internal-Query-Secret': env.INTERNAL_QUERY_SECRET ?? '',
              },
              signal: AbortSignal.timeout(10_000),
            }),
          retryableRpc(url)
        ),
    };
  }

  async config(eventId: number, playerIds: number[], lobbyOnly = false) {
    const response = await GetPantheonEventConfig(
      { eventId, playerIds, lobbyOnly },
      this.configuration
    );
    if (!response.ruleset) throw new Error('Event ruleset missing');
    return response.ruleset;
  }

  async spectatorDelay(eventId: number, playerIds: number[]) {
    const response = await GetPantheonEventConfig(
      { eventId, playerIds, lobbyOnly: false },
      this.configuration
    );
    return response.spectatorDelaySeconds ?? 300;
  }

  record(data: PantheonSessionPayload) {
    return RecordPantheonSession(data, this.configuration);
  }

  tournamentLobby(payload: PantheonTournamentPlayerPayload) {
    return GetPantheonTournamentLobby(payload, this.configuration);
  }
  tournamentReady(payload: PantheonTournamentPlayerPayload) {
    return SetPantheonTournamentReady(payload, this.configuration);
  }
  tournamentUnready(payload: PantheonTournamentPlayerPayload) {
    return UnsetPantheonTournamentReady(payload, this.configuration);
  }
  listTournaments() {
    return ListPantheonTournaments({}, this.configuration);
  }
  advanceTournament(payload: PantheonTournamentAdvancePayload) {
    return AdvancePantheonTournament(payload, this.configuration);
  }
  tournamentDisconnected(payload: PantheonTournamentDisconnectPayload) {
    return ReportPantheonTournamentDisconnect(payload, this.configuration);
  }
}
