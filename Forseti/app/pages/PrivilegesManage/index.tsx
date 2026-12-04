/*  Forseti: personal area & event control panel
 *  Copyright (C) 2023  o.klimenko aka ctizen
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import * as React from 'react';
import { useContext, useEffect, useState } from 'react';
import { usePageTitle } from '../../hooks/pageTitle';
import { nprogress } from '@mantine/nprogress';

import { authCtx } from '../../hooks/auth';
import { useApi } from '../../hooks/api';
import { useI18n } from '../../hooks/i18n';
import { ManagementTab } from './ManagementTab';
import { Container, LoadingOverlay } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Redirect } from 'wouter';
import { useStorage } from '../../hooks/storage';
import { EventAdmin, EventReferee } from 'tsclients/proto/atoms.pb';
import { ObserverManagement } from './ObserverManagement';

export const PrivilegesManage: React.FC<{ params: { id: string } }> = ({ params: { id } }) => {
  const eventId = parseInt(id, 10);
  const api = useApi();
  const i18n = useI18n();
  const storage = useStorage();
  const { isLoggedIn } = useContext(authCtx);
  const personId = storage.getPersonId();
  const [isLoading, setIsLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [eventAdmins, setEventAdmins] = useState<EventAdmin[]>([]);
  const [eventReferees, setEventReferees] = useState<EventReferee[]>([]);
  api.setEventId(eventId);
  usePageTitle(i18n._t('Manage privileges in event'));

  useEffect(() => {
    if (!personId || !isLoggedIn) {
      return;
    }
    nprogress.reset();
    nprogress.start();
    setIsLoading(true);
    let active = true;

    Promise.all([api.getEventAdmins(eventId), api.getEventReferees(eventId)])
      .then(async ([admins, referees]) => {
        const allowed =
          admins.some((admin) => admin.personId === personId) ||
          (await api.getSuperadminFlag(personId));
        if (!active) return;
        setCanManage(allowed);
        setEventAdmins(admins);
        setEventReferees(referees);
      })
      .catch((err: Error) => {
        if (!active) return;
        setCanManage(false);
        notifications.show({
          title: i18n._t('Error has occurred'),
          message: err.message,
          color: 'red',
        });
      })
      .finally(() => {
        if (!active) return;
        setIsLoading(false);
        nprogress.complete();
      });
    return () => {
      active = false;
      nprogress.complete();
    };
  }, [eventId, isLoggedIn, personId]);

  if (!personId) {
    return <Redirect to='/profile/login' />;
  }

  if (isLoading) {
    return <LoadingOverlay visible />;
  }

  if (!canManage) {
    return <Redirect to='/profile/manage' />;
  }

  return (
    <Container>
      <ManagementTab
        eventAdmins={eventAdmins}
        setEventAdmins={setEventAdmins}
        eventReferees={eventReferees}
        setEventReferees={setEventReferees}
        eventId={eventId}
      />
      <ObserverManagement key={eventId} eventId={eventId} />
    </Container>
  );
};
