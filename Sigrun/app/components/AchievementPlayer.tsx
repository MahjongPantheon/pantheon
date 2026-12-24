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

import * as React from 'react';
import { Anchor } from '@mantine/core';

/** Old cached achievements and event totals have no game references. */
export const AchievementPlayer: React.FC<{
  eventId: string;
  title: string;
  sessionHashes?: string[];
  gameLabel: string;
}> = ({ eventId, title, sessionHashes, gameLabel }) => {
  const hashes = [...new Set(sessionHashes?.filter(Boolean) ?? [])];
  if (hashes.length === 0) {
    return <>{title}</>;
  }
  return (
    <>
      {hashes.map((hash, index) => (
        <React.Fragment key={hash}>
          {index > 0 && ', '}
          <Anchor
            inherit
            underline='hover'
            href={`/event/${eventId}/game/${encodeURIComponent(hash)}`}
            title={`${gameLabel}${hashes.length > 1 ? ` (${index + 1})` : ''}`}
          >
            {title}
            {hashes.length > 1 ? ` (${index + 1})` : ''}
          </Anchor>
        </React.Fragment>
      ))}
    </>
  );
};
