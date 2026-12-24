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

import { renderToString } from 'react-dom/server';
import { useRemarkSync } from 'react-remark';
import strip from 'strip-markdown';
import { expect, it } from 'vitest';
import { descriptionText } from './descriptionText';

it.each([
  '',
  'Plain text & <literal> text',
  '# Heading\n\nTwo **bold** and *italic* paragraphs.\n\nThe next paragraph.',
  '- One\n- Two\n\n> Quoted text\n\nA `code` word and [link](https://example.test).',
  '![An image](image.png) &amp; &#x1f000; &#65; &lt;tag&gt;',
  'Before\n\n```js\nhidden code\n```\n\n<div>hidden HTML</div>\n\nAfter',
  'A hard  \nbreak\n\n---\n\nThe end',
  'Text '.repeat(100),
])('preserves description text without creating React or DOM representations: %s', (markdown) => {
  const old = renderToString(useRemarkSync(markdown, { remarkPlugins: [strip as any] }));
  const document = new DOMParser().parseFromString(old, 'text/html');
  expect(descriptionText(markdown)).toBe((document.body.textContent ?? '').slice(0, 300));
});
