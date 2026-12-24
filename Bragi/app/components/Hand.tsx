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
import { SimpleGrid } from '@mantine/core';
import { PropsWithChildren } from 'react';

const useStyles = createStyles(() => ({
  tileGrid: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 0,
    '@media (max-width: 42em)': { gridTemplateColumns: '1fr' },
  },
  hand: {
    display: 'flex',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '10px',
    margin: '10px 0',
  },
  closed: {
    backgroundColor: 'rgba(160, 160, 160, 0.2)',
    borderRadius: '4px',
    padding: '10px',
    margin: 0,
  },
  open: {
    padding: '10px',
    margin: 0,
  },
}));

export const TileGrid = ({ children }: PropsWithChildren) => {
  const { classes } = useStyles();
  return <SimpleGrid className={classes.tileGrid}>{children}</SimpleGrid>;
};

export const Hand = ({ children }: PropsWithChildren) => {
  const { classes } = useStyles();
  return <div className={classes.hand}>{children}</div>;
};

export const ClosedPart = ({ children }: PropsWithChildren) => {
  const { classes, cx } = useStyles();
  return <div className={cx(classes.hand, classes.closed)}>{children}</div>;
};

export const OpenPart = ({ children }: PropsWithChildren) => {
  const { classes, cx } = useStyles();
  return <div className={cx(classes.hand, classes.open)}>{children}</div>;
};

export const TileSet = ({ children }: PropsWithChildren) => {
  return (
    <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 0, alignItems: 'flex-end' }}>
      {children}
    </div>
  );
};
