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

import { Anchor, NavLink, useMantineColorScheme } from '@mantine/core';
import * as React from 'react';
import { useLocation } from 'wouter';

export enum ExternalTarget {
  NONE,
  SIGRUN,
  TYR,
}

export const MainMenuLink = ({
  href,
  icon,
  title,
  text,
  onClick,
  external,
  testId,
}: {
  href: string;
  icon: React.ReactNode;
  title?: string;
  text: string;
  onClick?: () => void;
  external?: ExternalTarget;
  testId: string;
}) => {
  const [, navigate] = useLocation();
  const isDark = useMantineColorScheme().colorScheme === 'dark';
  const color = isDark
    ? external === ExternalTarget.SIGRUN
      ? '#7e95c4'
      : external === ExternalTarget.TYR
        ? '#4f724c'
        : '#784421'
    : external === ExternalTarget.SIGRUN
      ? '#7e95c4'
      : external === ExternalTarget.TYR
        ? '#b1ffa8'
        : '#DCA57F';
  return (
    <Anchor
      data-testid={testId}
      c='var(--mantine-color-text)'
      style={{ borderLeft: '10px solid ' + color, marginBottom: '2px', textDecoration: 'none' }}
      href={href}
      onClick={
        external
          ? undefined
          : (e) => {
              navigate(href);
              onClick?.();
              e.preventDefault();
            }
      }
      target={external ? '_blank' : undefined}
      title={title ?? text}
    >
      <NavLink
        component='span'
        styles={{ label: { fontSize: '18px' } }}
        leftSection={icon}
        label={text}
      />
    </Anchor>
  );
};
