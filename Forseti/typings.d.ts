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

interface Window {
  __REDUX_DEVTOOLS_EXTENSION_COMPOSE__: any;
  __cfg: {
    SIGRUN_URL: string;
    FORSETI_URL: string;
    MIMIR_URL: string;
    FREY_URL: string;
    TYR_URL: string;
    COOKIE_DOMAIN: string;
    STAT_HOST: string;
    ROOT_HOST: string;
    STAT_SITE_ID: string;
    ADMIN_EMAIL: string;
  };
}

declare module '*.svg?svgr' {
  import React from 'react';

  const SVG: React.VFC<React.SVGProps<SVGSVGElement>>;
  // eslint-disable-next-line import/no-default-export
  export default SVG;
}

declare module '*.css' {
  interface IClassNames {
    [className: string]: string;
  }
  const classNames: IClassNames;
  export = classNames;
}
