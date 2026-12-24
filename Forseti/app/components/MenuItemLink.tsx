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

import { Menu } from '@mantine/core';
import * as React from 'react';
import { useLocation } from 'wouter';

export const MenuItemLink = ({
  href,
  icon,
  title,
  text,
  external,
  testId,
}: {
  href: string;
  icon: React.ReactNode;
  title?: string;
  text: string;
  external?: boolean;
  testId: string;
}) => {
  const [, navigate] = useLocation();
  return (
    <Menu.Item
      data-testid={testId}
      component='a'
      href={href}
      target={external ? '_blank' : undefined}
      onClick={
        external
          ? undefined
          : (e) => {
              navigate(href);
              e.preventDefault();
            }
      }
      leftSection={icon}
      title={title ?? text}
    >
      {text}
    </Menu.Item>
  );
};
