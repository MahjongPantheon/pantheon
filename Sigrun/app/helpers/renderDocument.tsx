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

import { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';

// React 19 hoists metadata into <head> only when rendering a full document.
// Keep the root markup untouched so the client can hydrate it normally.
export function renderDocument(children: ReactNode) {
  const document = renderToString(
    <html>
      <head />
      <body>
        <div id='root'>{children}</div>
      </body>
    </html>
  );
  const headStart = document.indexOf('<head>') + '<head>'.length;
  const headEnd = document.indexOf('</head>');
  const rootStart = document.indexOf('<div id="root">', headEnd) + '<div id="root">'.length;
  const rootEnd = document.lastIndexOf('</div></body>');

  return { head: document.slice(headStart, headEnd), appHtml: document.slice(rootStart, rootEnd) };
}
