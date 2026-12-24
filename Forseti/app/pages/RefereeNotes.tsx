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

import { Container } from '@mantine/core';
import { Redirect } from 'wouter';
import { RefereeNotes as Notes } from '../components/RefereeNotes';
import { useApi } from '../hooks/api';
import { useI18n } from '../hooks/i18n';
import { usePageTitle } from '../hooks/pageTitle';
import { useStorage } from '../hooks/storage';

export const RefereeNotes = ({ params: { id } }: { params: { id: string } }) => {
  const i18n = useI18n();
  const storage = useStorage();
  const api = useApi();
  api.setEventId(Number(id));
  usePageTitle(i18n._t('Referee notes'));
  if (!storage.getPersonId()) return <Redirect to='/profile/login' />;
  return (
    <Container data-testid='forseti-referee-notes-page'>
      <Notes key={id} eventId={Number(id)} />
    </Container>
  );
};
