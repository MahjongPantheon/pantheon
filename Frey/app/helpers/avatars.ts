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

type AvatarSettings = {
  GULLVEIG_URL_INTERNAL?: string;
  GULLVEIG_URL?: string;
};

export function getGullveigUrl(
  settings: AvatarSettings,
  environment: Record<string, string | undefined> = process.env
) {
  return (
    environment.GULLVEIG_URL_INTERNAL ??
    settings.GULLVEIG_URL_INTERNAL ??
    environment.GULLVEIG_URL ??
    settings.GULLVEIG_URL ??
    'http://gullveig.pantheon.internal'
  );
}

export async function uploadAvatar(
  url: string,
  personId: number,
  avatarData: string,
  uploadSecret: string
) {
  // An ordinary profile edit keeps the previously uploaded file.
  if (!avatarData) return;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Internal-Query-Secret': uploadSecret },
    body: JSON.stringify({ userId: personId, avatar: avatarData }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Avatar upload failed');
  const result = (await response.json()) as { ok?: boolean } | null;
  if (result?.ok !== true) throw new Error('Avatar upload failed');
}
