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

import unified from 'unified';
import remarkParse from 'remark-parse';
import strip from 'strip-markdown';

const parser = unified()
  .use(remarkParse)
  .use(strip as any);
type TextNode = { value?: string; children?: TextNode[] };
const text = (node: TextNode): string => node.value ?? node.children?.map(text).join('') ?? '';

export function descriptionText(markdown: string): string {
  const tree = parser.runSync(parser.parse(markdown)) as TextNode;
  return (tree.children ?? []).map(text).join('\n').slice(0, 300);
}
