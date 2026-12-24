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

import { authenticateCaller } from '../helpers/authentication.js';
import { GHOST_PLAYER_ID } from '../../../Common/constants.js';
import { BOT_REPLACEMENT_ID } from '../../../Common/pantheonTournament.js';
import { TransactionPropagation } from '@mikro-orm/core';
import { PersonEx, Player } from 'tsclients/proto/atoms.pb.js';
import { Model } from './Model.js';
import { playerInfo } from '../helpers/cache/schema.js';
import { EventRegistrationModel } from './EventRegistrationModel.js';
import { SessionPlayerEntity } from '../entities/SessionPlayer.entity.js';
import { SessionModel } from './SessionModel.js';
import { filterPersonalData, filterPersonalDataSingle } from '../helpers/filterPersonalData.js';

export class PlayerModel extends Model {
  async findById(ids: number[], skipCache = false, filterPD = true): Promise<PersonEx[]> {
    const requestedIds = ids;
    ids = ids.filter((id) => id !== GHOST_PLAYER_ID && id !== BOT_REPLACEMENT_ID);
    let missingIds: number[] = [];
    const fetchedData = new Map<number, PersonEx>();
    const fetchedRemote = new Map<number, PersonEx>();

    if (!skipCache) {
      await Promise.all(
        ids.map((id) =>
          this.repo.cache.client
            .get(playerInfo(id))
            .then((info) => {
              fetchedData.set(id, info as PersonEx);
            })
            .catch(() => {
              missingIds.push(id);
            })
        )
      );
    } else {
      missingIds = ids;
    }

    if (missingIds.length > 0) {
      const data = await this.repo.frey.GetPersonalInfo({
        ids: missingIds,
      });
      const promises: Promise<boolean>[] = [];
      data.people.forEach((person) => {
        promises.push(this.repo.cache.client.set(playerInfo(person.id), person, 300));
        fetchedRemote.set(person.id, person);
      });
      await Promise.all(promises);
    }

    const allData: PersonEx[] = [];
    for (const id of requestedIds) {
      if (id === BOT_REPLACEMENT_ID) {
        allData.push(PersonEx.initialize({ id, title: 'Smart bot', nickname: 'Smart bot' }));
        continue;
      }
      if (id === GHOST_PLAYER_ID) {
        allData.push({ ...filterPersonalDataSingle(), id, title: '', lastUpdate: '' });
        continue;
      }
      if (fetchedData.has(id)) {
        allData.push(fetchedData.get(id)!);
      }
      if (fetchedRemote.has(id)) {
        allData.push(fetchedRemote.get(id)!);
      }
    }

    if (filterPD) {
      return filterPersonalData(allData);
    } else {
      return allData;
    }
  }

  async findByTenhouId(ids: string[]): Promise<Record<string, PersonEx>> {
    const data = await this.repo.frey.FindByTenhouIds({ ids });
    return data.people.reduce(
      (acc, player) => {
        acc[player.tenhouId] = filterPersonalDataSingle(player);
        return acc;
      },
      {} as Record<string, PersonEx>
    );
  }

  async findByRoninIds(ids: string[]): Promise<Record<string, PersonEx>> {
    const data = await this.repo.frey.FindByRoninIds({ ids });
    const byLowerRoninId = new Map(
      data.people.map((player) => [player.roninId.toLowerCase(), filterPersonalDataSingle(player)])
    );
    return Object.fromEntries(
      ids.flatMap((id) => {
        const player = byLowerRoninId.get(id.toLowerCase());
        return player ? [[id, player]] : [];
      })
    );
  }

  async findMajsoulAccounts(
    ids: [string, number][] // ms_nickname, ms_account_id
  ): Promise<Record<string, PersonEx>> {
    const data = await this.repo.frey.FindByMajsoulAccountId({
      ids: ids.map(([nickname, accountId]) => ({ nickname, accountId })),
    });
    return data.people.reduce(
      (acc, player) => {
        acc[player.msNickname + '-' + player.msAccountId] = filterPersonalDataSingle(player);
        return acc;
      },
      {} as Record<string, PersonEx>
    );
  }

  async findPlayersForEvents(eventIds: number[]) {
    const regModel = this.getModel(EventRegistrationModel);
    const registrationData = await regModel.findReplacementMapByEvent(eventIds);
    const playerIds = (await regModel.findByEventId(eventIds)).map((p) => p.playerId);
    return this._findPlayers(playerIds, registrationData);
  }

  async findPlayerIdsForSessions(
    sessionIds: number[],
    options: { disableIdentityMap?: boolean } = {}
  ): Promise<Array<[number, number]>> {
    return (
      await this.repo.em.findAll(SessionPlayerEntity, {
        fields: ['playerId', 'session.id'],
        disableIdentityMap: options.disableIdentityMap,
        where: {
          session: { $in: sessionIds },
        },
        orderBy: { order: 1 },
      })
    ).map((reg) => [reg.playerId, reg.session.id]);
  }

  async findPlayersForSessions(sessionHashList: string[], substituteReplacements = false) {
    const sessionModel = this.getModel(SessionModel);
    const session = await sessionModel.findByRepresentationalHash(sessionHashList, ['event']);
    if (session.length === 0) {
      return {
        playersData: {
          players: [] as PersonEx[],
          replaceMap: new Map<number, PersonEx>(),
        },
        playerBySession: [],
      };
    }
    const playerBySession = await this.findPlayerIdsForSessions(session.map((s) => s.id));

    const playerIds = playerBySession.map((p) => p[0]);

    const regModel = this.getModel(EventRegistrationModel);
    const registrationData = await regModel.fetchPlayersRegDataByIds(
      [session[0].event.id],
      playerIds
    );
    const replacements = new Map<number, number>();
    if (substituteReplacements) {
      for (const registration of registrationData) {
        if (registration.replacementId) {
          replacements.set(registration.replacementId, registration.playerId);
        }
      }
    }

    const playersData = await this._findPlayers(playerIds, replacements);
    // reorder players to match order at the table
    playersData.players.sort((a, b) => playerIds.indexOf(a.id) - playerIds.indexOf(b.id));
    return { playersData, playerBySession };
  }

  async _findPlayers(
    ids: number[],
    replacements: Map<number, number> // replacementId -> id : note backward map
  ) {
    const players = await this.findById(ids);
    const replaceMap = new Map<number, PersonEx>();

    if (replacements.size > 0) {
      const replacementPlayers = await this.findById([...replacements.keys()]);
      for (const player of replacementPlayers) {
        if (replacements.has(player.id)) {
          replaceMap.set(replacements.get(player.id)!, player);
        }
      }
    }

    return { players, replaceMap };
  }

  substituteReplacements(players: PersonEx[], replacements: Map<number, PersonEx>) {
    return players.map((p) => {
      if (replacements.has(p.id)) {
        // Scores and rounds still refer to the original player ID.
        return { ...replacements.get(p.id)!, id: p.id };
      }
      return p;
    });
  }

  async isEventAdmin(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        const personId = this.repo.meta.personId;
        if (!personId || !(await authenticateCaller(this.repo))) return false;
        const isSuperadmin = await this.repo.frey.GetSuperadminFlag({ personId });
        if (isSuperadmin.isAdmin) return true;
        const data = await this.repo.frey.GetEventAdmins({ eventId });
        return data.admins.some((admin) => admin.personId === personId);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async isEventReferee(eventId: number) {
    const personId = this.repo.meta.personId;
    if (!personId || !(await authenticateCaller(this.repo))) return false;
    const data = await this.repo.frey.GetEventReferees({ eventId });
    return data.referees.some((referee) => referee.personId === personId);
  }

  async getPlayer(playerId: number): Promise<{ players: Player }> {
    return this.repo.em.transactional(
      async () => {
        const data = await this.repo.frey.GetPersonalInfo({
          ids: [playerId],
        });
        return {
          players: {
            id: data.people[0].id,
            title: data.people[0].title,
            tenhouId: data.people[0].tenhouId,
            roninId: data.people[0].roninId,
            hasAvatar: data.people[0].hasAvatar,
            lastUpdate: data.people[0].lastUpdate,
          },
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async notifyGameStartingSoon(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        const regModel = this.getModel(EventRegistrationModel);
        const eventRegModel = this.getModel(EventRegistrationModel);
        const [whoPlays, replacements] = await Promise.all([
          regModel.findByEventId([eventId]),
          eventRegModel.getSubstitutionPlayers(eventId),
        ]);
        const playerIds = whoPlays.map(
          (player) => replacements[player.playerId] ?? player.playerId
        );
        await this.repo.skirnir.messageSessionStartingSoon(playerIds, eventId);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async callReferee(eventId: number, tableIndex: number) {
    return this.repo.em.transactional(
      async () => {
        await this.repo.skirnir.messageCallReferee(eventId, tableIndex);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }
}
