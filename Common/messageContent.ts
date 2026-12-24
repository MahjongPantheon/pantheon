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

export const messageExpirationDays: readonly number[] = [1, 3, 7, 15, 30];

/** A deliberately small Markdown dialect, rendered as text and images, never HTML. */
export type MessageRun = { text: string; bold: boolean; italic: boolean; underline: boolean };
export type MessageBlock =
  | { kind: 'text'; runs: MessageRun[] }
  | { kind: 'image'; source: string; alt: string };

export function messageImageUrl(value: string) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function messageContent(body: string): MessageBlock[] {
  const blocks: MessageBlock[] = [];
  for (const line of body.split('\n')) {
    const picture = /^!\[([^\]]*)\]\(([^\s)]+)\)$/.exec(line.trim());
    if (picture && messageImageUrl(picture[2])) {
      blocks.push({ kind: 'image', source: picture[2], alt: picture[1] });
      continue;
    }
    const runs: MessageRun[] = [];
    const style = { bold: false, italic: false, underline: false };
    const tokens = line.split(/(\*\*|__|\*)/);
    for (const token of tokens) {
      const key =
        token === '**' ? 'bold' : token === '__' ? 'underline' : token === '*' ? 'italic' : null;
      if (key) style[key] = !style[key];
      else if (token) runs.push({ text: token, ...style });
    }
    blocks.push({ kind: 'text', runs });
  }
  return blocks;
}

export function messagePreview(body: string) {
  return messageContent(body)
    .map((block) =>
      block.kind === 'image' ? block.alt : block.runs.map((run) => run.text).join('')
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}
