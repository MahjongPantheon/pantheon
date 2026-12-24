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

import { messageContent } from '../../../Common/messageContent';

export function MessageBody({ body }: { body: string }) {
  return (
    <div style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
      {messageContent(body).map((block, index) =>
        block.kind === 'image' ? (
          <img
            key={index}
            src={block.source}
            alt={block.alt}
            loading='lazy'
            referrerPolicy='no-referrer'
            style={{ display: 'block', maxWidth: '100%', maxHeight: 320, marginBlock: 12 }}
          />
        ) : (
          <div key={index} style={{ minHeight: '1.5em' }}>
            {block.runs.map((run, position) => (
              <span
                key={position}
                style={{
                  fontWeight: run.bold ? 700 : undefined,
                  fontStyle: run.italic ? 'italic' : undefined,
                  textDecoration: run.underline ? 'underline' : undefined,
                }}
              >
                {run.text}
              </span>
            ))}
          </div>
        )
      )}
    </div>
  );
}
