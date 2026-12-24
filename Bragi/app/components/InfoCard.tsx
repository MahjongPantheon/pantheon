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

import { createStyles } from '@mantine/emotion';
import { Avatar, Text, Group, useMantineColorScheme } from '@mantine/core';
import { IconAt, IconBrandGithub } from '@tabler/icons-react';

const useStyles = createStyles((theme, { dark }: { dark: boolean }) => ({
  icon: {
    color: dark ? theme.colors.dark[1] : theme.colors.gray[8],
  },

  name: {
    fontFamily: `IBM Plex Sans, ${theme.fontFamily}`,
  },
}));

interface UserInfoIconsProps {
  avatar: string | null;
  name: string;
  title: string;
  github?: string;
  email?: string;
}

export function InfoCard({ avatar, name, title, github, email }: UserInfoIconsProps) {
  const { classes } = useStyles({ dark: useMantineColorScheme().colorScheme === 'dark' });
  return (
    <div>
      <Group wrap='nowrap'>
        <Avatar src={avatar} size={94} radius='md' />
        <div>
          <Text fz='xs' tt='uppercase' fw={700} c='dimmed'>
            {title}
          </Text>

          <Text fz='lg' fw={500} className={classes.name}>
            {name}
          </Text>

          <Group gap={6}>
            {email && (
              <Group wrap='nowrap' gap={10} mt={3}>
                <a href={`mailto:${email}`} target='_blank'>
                  <Text fz='xs' c='dimmed'>
                    <IconAt stroke={1.5} size='1rem' className={classes.icon} />
                  </Text>
                </a>
              </Group>
            )}

            {github && (
              <Group wrap='nowrap' gap={10} mt={5}>
                <Text fz='xs' c='dimmed'>
                  <a href={github} target='_blank'>
                    <IconBrandGithub stroke={1.5} size='1rem' className={classes.icon} />
                  </a>
                </Text>
              </Group>
            )}
          </Group>
        </div>
      </Group>
    </div>
  );
}
